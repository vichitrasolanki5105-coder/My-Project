const nodemailer = require("nodemailer");
const EmailLog = require("../models/EmailLog");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

let cachedTransporter = null;
let cachedConfigSignature = "";

function isValidEmailAddress(email) {
  return EMAIL_REGEX.test(String(email || "").trim());
}

function getSmtpConfig() {
  const host = String(process.env.SMTP_HOST || "").trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = String(process.env.SMTP_USER || "").trim();
  const pass = String(process.env.SMTP_PASS || "");
  const from = String(process.env.EMAIL_FROM || user || "").trim();
  const secure =
    process.env.SMTP_SECURE === "true" ||
    (process.env.SMTP_SECURE !== "false" && port === 465);

  return { host, port, user, pass, from, secure };
}

function isSmtpConfigured() {
  const { host, port, user, pass, from } = getSmtpConfig();
  return Boolean(host && port > 0 && user && pass && from);
}

function getTransporter() {
  if (!isSmtpConfigured()) {
    return null;
  }

  const cfg = getSmtpConfig();
  const signature = `${cfg.host}:${cfg.port}:${cfg.user}:${cfg.secure}`;

  if (cachedTransporter && cachedConfigSignature === signature) {
    return cachedTransporter;
  }

  cachedTransporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  cachedConfigSignature = signature;

  return cachedTransporter;
}

async function verifySmtpConnection() {
  const transporter = getTransporter();
  if (!transporter) {
    return {
      configured: false,
      connected: false,
      message:
        "SMTP credentials are not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM in environment variables.",
    };
  }

  try {
    await transporter.verify();
    return {
      configured: true,
      connected: true,
      message: "SMTP connection verified successfully.",
    };
  } catch (error) {
    return {
      configured: true,
      connected: false,
      message: error?.message || "SMTP verification failed.",
    };
  }
}

function getAppBaseUrl(req) {
  const envUrl = String(process.env.APP_URL || "").trim().replace(/\/$/, "");
  if (envUrl) return envUrl;

  if (req && req.headers?.origin) {
    const origin = String(req.headers.origin).trim().replace(/\/$/, "");
    if (/^https?:\/\//i.test(origin)) return origin;
  }

  const firstClient = String(process.env.CLIENT_URL || "")
    .split(",")[0]
    .trim()
    .replace(/\/$/, "");
  if (firstClient) return firstClient;

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${String(process.env.VERCEL_PROJECT_PRODUCTION_URL).replace(/^https?:\/\//i, "").replace(/\/$/, "")}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${String(process.env.VERCEL_URL).replace(/^https?:\/\//i, "").replace(/\/$/, "")}`;
  }

  return "http://localhost:5173";
}

function isPreferenceEnabled(user, preferenceKey) {
  // Password reset / critical security emails ignore optional toggles
  if (!preferenceKey) return true;

  const prefs = user?.notificationPreferences || {};
  if (prefs.emailNotifications === false) return false;
  if (prefs[preferenceKey] === false) return false;
  return true;
}

/**
 * Send an email once per unique eventKey using Nodemailer SMTP.
 * Respects user notification preferences and logs status in MongoDB without throwing.
 */
async function sendEmailOnce({
  user,
  emailType,
  eventKey,
  preferenceKey = null,
  to,
  template,
}) {
  const recipient = String(to || user?.email || "").trim().toLowerCase();
  const safeEventKey = String(eventKey || "").trim();

  if (!safeEventKey) {
    console.warn(`[Email] Missing eventKey for ${emailType}; skipped.`);
    return { sent: false, skipped: true, reason: "missing_event_key" };
  }

  if (!isValidEmailAddress(recipient)) {
    console.warn(`[Email] Invalid recipient address for ${emailType}; skipped.`);
    return { sent: false, skipped: true, reason: "invalid_email" };
  }

  if (!isPreferenceEnabled(user, preferenceKey)) {
    return { sent: false, skipped: true, reason: "disabled_by_user" };
  }

  // Reserve eventKey atomically to prevent duplicate emails for the same event
  let logDoc = null;
  try {
    logDoc = await EmailLog.create({
      user: user?._id || null,
      emailType,
      eventKey: safeEventKey,
      recipient,
      subject: String(template?.subject || "").slice(0, 200),
      status: "pending",
    });
  } catch (dupErr) {
    if (dupErr?.code === 11000) {
      return { sent: false, skipped: true, reason: "duplicate_event" };
    }
    console.warn(`[Email] Could not create EmailLog for ${emailType}: ${dupErr?.message}`);
    // Proceed only if it wasn't a duplicate key error
  }

  const transporter = getTransporter();
  if (!transporter) {
    const msg = "SMTP is not configured (missing SMTP_HOST/PORT/USER/PASS/EMAIL_FROM).";
    if (logDoc) {
      logDoc.status = "skipped";
      logDoc.error = msg;
      await logDoc.save().catch(() => {});
    }
    console.warn(`[Email] Skipped ${emailType}: ${msg}`);
    return { sent: false, skipped: true, reason: "smtp_not_configured", message: msg };
  }

  const { from } = getSmtpConfig();

  try {
    const info = await transporter.sendMail({
      from,
      to: recipient,
      subject: template.subject,
      text: template.text,
      html: template.html,
    });

    if (logDoc) {
      logDoc.status = "sent";
      logDoc.messageId = String(info?.messageId || "");
      logDoc.sentAt = new Date();
      logDoc.error = "";
      await logDoc.save().catch(() => {});
    }

    return {
      sent: true,
      messageId: info?.messageId || "",
    };
  } catch (error) {
    const errMsg = String(error?.message || "SMTP send failed").slice(0, 500);
    if (logDoc) {
      logDoc.status = "failed";
      logDoc.error = errMsg;
      await logDoc.save().catch(() => {});
    }
    console.error(`[Email] Failed to send ${emailType}: ${errMsg}`);
    return {
      sent: false,
      failed: true,
      reason: "smtp_error",
      message: errMsg,
    };
  }
}

/**
 * Sends a security email directly via SMTP (never logs OTP/secrets) and returns status.
 */
async function sendDirectEmail({ to, template }) {
  const recipient = String(to || "").trim().toLowerCase();
  if (!isValidEmailAddress(recipient)) {
    return { sent: false, reason: "invalid_email", message: "Invalid email address." };
  }

  const transporter = getTransporter();
  if (!transporter) {
    return {
      sent: false,
      reason: "smtp_not_configured",
      message: "SMTP is not configured on the server. Add SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, and EMAIL_FROM in backend/.env.",
    };
  }

  const { from } = getSmtpConfig();
  try {
    const info = await transporter.sendMail({
      from,
      to: recipient,
      subject: template.subject,
      text: template.text,
      html: template.html,
    });
    return { sent: true, messageId: info?.messageId || "" };
  } catch (error) {
    return {
      sent: false,
      reason: "smtp_error",
      message: String(error?.message || "Failed to send email.").slice(0, 300),
    };
  }
}

/**
 * Dispatch an email asynchronously without blocking HTTP responses.
 */
function dispatchEmailInBackground(payload) {
  Promise.resolve()
    .then(() => sendEmailOnce(payload))
    .catch((err) => {
      console.error(`[Email] Background dispatch error (${payload?.emailType}): ${err?.message}`);
    });
}

module.exports = {
  isValidEmailAddress,
  isSmtpConfigured,
  verifySmtpConnection,
  getAppBaseUrl,
  isPreferenceEnabled,
  sendEmailOnce,
  sendDirectEmail,
  dispatchEmailInBackground,
};
