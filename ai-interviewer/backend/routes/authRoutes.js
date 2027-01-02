const crypto = require("crypto");
const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../models/user");
const SignupOtp = require("../models/SignupOtp");
const { protect, isAuthorizedAdmin } = require("../middleware/authMiddleware");
const {
  getAppBaseUrl,
  isValidEmailAddress,
  sendEmailOnce,
  sendDirectEmail,
  dispatchEmailInBackground,
} = require("../services/emailService");
const {
  buildWelcomeEmail,
  buildPasswordResetEmail,
  buildSignupOtpEmail,
} = require("../services/emailTemplates");

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

const isValidEmail = (email) => isValidEmailAddress(email);

function serializeUser(user) {
  const prefs = user?.notificationPreferences || {};
  const authorizedAdmin = isAuthorizedAdmin(user);
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: authorizedAdmin ? "admin" : "user",
    isAdmin: authorizedAdmin,
    isActive: user.isActive !== false,
    notificationPreferences: {
      emailNotifications: prefs.emailNotifications !== false,
      interviewResultEmails: prefs.interviewResultEmails !== false,
      learningRoadmapEmails: prefs.learningRoadmapEmails !== false,
      performanceReportEmails: prefs.performanceReportEmails !== false,
    },
  };
}

const OTP_EXPIRY_MINUTES = 5;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function hashOtp(otp) {
  return crypto.createHash("sha256").update(String(otp)).digest("hex");
}

// POST /api/auth/send-otp - Validate signup fields, store hashed OTP & send via SMTP
router.post("/send-otp", async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const confirmPassword = String(
      req.body?.confirmPassword !== undefined ? req.body.confirmPassword : password
    );

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Please fill in Full Name, Email Address, and Password.",
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        message: "Please enter a valid email address.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters.",
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        message: "Password and Confirm Password do not match.",
      });
    }

    const existingUser = await User.findOne({ email }).select("_id").lean();
    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists. Please sign in instead.",
      });
    }

    // Enforce resend cooldown
    const existingOtp = await SignupOtp.findOne({ email }).lean();
    if (existingOtp && existingOtp.lastSentAt) {
      const elapsed = Date.now() - new Date(existingOtp.lastSentAt).getTime();
      if (elapsed < OTP_RESEND_COOLDOWN_MS) {
        const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsed) / 1000);
        return res.status(429).json({
          message: `Please wait ${waitSec}s before requesting a new verification code.`,
          retryAfterSeconds: waitSec,
        });
      }
    }

    // Cryptographically random 6-digit OTP (NEVER returned in API response or logged)
    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashOtp(otp);
    const passwordHash = await bcrypt.hash(password, 10);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await SignupOtp.findOneAndUpdate(
      { email },
      {
        $set: {
          name,
          email,
          passwordHash,
          otpHash,
          attempts: 0,
          maxAttempts: OTP_MAX_ATTEMPTS,
          lastSentAt: new Date(),
          used: false,
          expiresAt,
        },
      },
      { upsert: true, returnDocument: "after" }
    );

    const mailRes = await sendDirectEmail({
      to: email,
      template: buildSignupOtpEmail({
        name,
        otp,
        expiresMinutes: OTP_EXPIRY_MINUTES,
      }),
    });

    if (!mailRes.sent) {
      return res.status(mailRes.reason === "smtp_not_configured" ? 503 : 502).json({
        message:
          mailRes.message ||
          "Unable to send verification code right now. Please try again later.",
      });
    }

    return res.json({
      message: "A 6-digit verification code has been sent to your email.",
      expiresInSeconds: OTP_EXPIRY_MINUTES * 60,
      cooldownSeconds: Math.round(OTP_RESEND_COOLDOWN_MS / 1000),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to send verification OTP.",
    });
  }
});

// POST /api/auth/verify-otp - Verify hashed OTP, create verified User, auto-login
router.post("/verify-otp", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const otp = String(req.body?.otp || "").trim();

    if (!isValidEmail(email)) {
      return res.status(400).json({ message: "Please provide a valid email address." });
    }
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: "Please enter a valid 6-digit OTP code." });
    }

    const record = await SignupOtp.findOne({ email });
    if (!record || record.used) {
      return res.status(400).json({
        message: "No active verification code found. Please request a new OTP.",
      });
    }

    if (record.expiresAt.getTime() < Date.now()) {
      await SignupOtp.deleteOne({ _id: record._id });
      return res.status(400).json({
        message: "This OTP has expired. Please request a new verification code.",
      });
    }

    if (record.attempts >= (record.maxAttempts || OTP_MAX_ATTEMPTS)) {
      await SignupOtp.deleteOne({ _id: record._id });
      return res.status(429).json({
        message: "Too many incorrect attempts. Please request a new verification code.",
      });
    }

    const candidateHash = hashOtp(otp);
    const isMatch = crypto.timingSafeEqual(
      Buffer.from(candidateHash, "hex"),
      Buffer.from(record.otpHash, "hex")
    );

    if (!isMatch) {
      record.attempts += 1;
      await record.save();
      const remaining = Math.max(0, (record.maxAttempts || OTP_MAX_ATTEMPTS) - record.attempts);
      return res.status(400).json({
        message:
          remaining > 0
            ? `Incorrect OTP code. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`
            : "Too many incorrect attempts. Please request a new OTP.",
      });
    }

    // Check duplicate again just in case of race condition
    const alreadyExists = await User.findOne({ email }).select("_id").lean();
    if (alreadyExists) {
      await SignupOtp.deleteOne({ _id: record._id });
      return res.status(409).json({
        message: "An account with this email already exists. Please sign in.",
      });
    }

    // Mark OTP used & remove to strictly prevent reuse
    record.used = true;
    await record.save();
    await SignupOtp.deleteOne({ _id: record._id });

    const user = await User.create({
      name: record.name,
      email: record.email,
      password: record.passwordHash,
      authProvider: "local",
      isEmailVerified: true,
      role: "user", // Strictly prevent self-assigned admin role
      isActive: true,
    });

    const appUrl = getAppBaseUrl(req);
    dispatchEmailInBackground({
      user,
      emailType: "welcome",
      eventKey: `welcome:${user._id}`,
      preferenceKey: "emailNotifications",
      to: user.email,
      template: buildWelcomeEmail({ name: user.name, appUrl }),
    });

    return res.status(201).json({
      message: "Email verified successfully! Your account is now active.",
      token: generateToken(user._id),
      user: serializeUser(user),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to verify OTP.",
    });
  }
});

// SIGNUP API (deprecated in favor of OTP flow — returns clear guidance unless existing direct callers)
router.post("/signup", async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Please fill all required fields",
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        message: "Please enter a valid email address",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters",
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists",
      });
    }

    const user = await User.create({
      name,
      email,
      password,
      role: "user", // Strictly prevent self-assigned admin role via signup
      isActive: true,
    });

    // Send Welcome Email asynchronously (non-blocking, deduplicated per user)
    const appUrl = getAppBaseUrl(req);
    dispatchEmailInBackground({
      user,
      emailType: "welcome",
      eventKey: `welcome:${user._id}`,
      preferenceKey: "emailNotifications",
      to: user.email,
      template: buildWelcomeEmail({ name: user.name, appUrl }),
    });

    return res.status(201).json({
      message: "Signup successful",
      token: generateToken(user._id),
      user: serializeUser(user),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to create account",
    });
  }
});

// LOGIN API
router.post("/login", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!email || !password) {
      return res.status(400).json({
        message: "Please enter both email and password",
      });
    }

    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        message: "Your account has been deactivated. Please contact an administrator.",
      });
    }

    return res.json({
      message: "Login successful",
      token: generateToken(user._id),
      user: serializeUser(user),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Login failed",
    });
  }
});

// POST /api/auth/forgot-password - Generate expiring reset token & email reset link
router.post("/forgot-password", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email || !isValidEmail(email)) {
      return res.status(400).json({
        message: "Please enter a valid email address",
      });
    }

    const user = await User.findOne({ email });
    const genericMessage =
      "If an account exists with that email, a password reset link has been sent.";

    if (!user) {
      return res.json({ message: genericMessage });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");
    const expiresMinutes = 60;

    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpiresAt = new Date(
      Date.now() + expiresMinutes * 60 * 1000
    );
    await user.save();

    const appUrl = getAppBaseUrl(req);
    const resetUrl = `${appUrl}/?resetToken=${encodeURIComponent(rawToken)}`;

    // Unique per generated token hash so repeated valid requests can send new links without duplicating the same link
    await sendEmailOnce({
      user,
      emailType: "password_reset",
      eventKey: `password_reset:${user._id}:${tokenHash.slice(0, 16)}`,
      preferenceKey: null, // Security email ignores non-essential toggles
      to: user.email,
      template: buildPasswordResetEmail({
        name: user.name,
        resetUrl,
        expiresMinutes,
      }),
    });

    return res.json({ message: genericMessage });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Unable to process password reset request",
    });
  }
});

// POST /api/auth/reset-password - Validate expiring token & update password securely
router.post("/reset-password", async (req, res) => {
  try {
    const rawToken = String(req.body?.token || "").trim();
    const newPassword = String(req.body?.password || "");

    if (!rawToken) {
      return res.status(400).json({
        message: "Password reset token is required",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        message: "New password must be at least 6 characters",
      });
    }

    const tokenHash = crypto
      .createHash("sha256")
      .update(rawToken)
      .digest("hex");

    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        message: "This password reset link is invalid or has expired.",
      });
    }

    user.password = newPassword;
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    await user.save();

    return res.json({
      message: "Your password has been reset successfully. You can now sign in.",
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to reset password",
    });
  }
});

// GET CURRENT LOGGED-IN USER (SESSION RESTORE)
router.get("/me", protect, async (req, res) => {
  return res.json({
    user: serializeUser(req.user),
  });
});

module.exports = router;
