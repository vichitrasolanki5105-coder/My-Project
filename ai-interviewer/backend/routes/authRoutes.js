const crypto = require("crypto");
const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const { protect, isAuthorizedAdmin } = require("../middleware/authMiddleware");
const {
  getAppBaseUrl,
  isValidEmailAddress,
  sendEmailOnce,
  dispatchEmailInBackground,
} = require("../services/emailService");
const {
  buildWelcomeEmail,
  buildPasswordResetEmail,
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

// SIGNUP API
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
