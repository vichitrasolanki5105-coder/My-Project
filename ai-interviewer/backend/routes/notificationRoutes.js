const express = require("express");
const router = express.Router();
const User = require("../models/user");
const { protect } = require("../middleware/authMiddleware");
const { isSmtpConfigured } = require("../services/emailService");

const DEFAULT_PREFERENCES = {
  emailNotifications: true,
  interviewResultEmails: true,
  learningRoadmapEmails: true,
  performanceReportEmails: true,
};

function sanitizePreferences(raw) {
  return {
    emailNotifications:
      raw?.emailNotifications !== undefined
        ? Boolean(raw.emailNotifications)
        : DEFAULT_PREFERENCES.emailNotifications,
    interviewResultEmails:
      raw?.interviewResultEmails !== undefined
        ? Boolean(raw.interviewResultEmails)
        : DEFAULT_PREFERENCES.interviewResultEmails,
    learningRoadmapEmails:
      raw?.learningRoadmapEmails !== undefined
        ? Boolean(raw.learningRoadmapEmails)
        : DEFAULT_PREFERENCES.learningRoadmapEmails,
    performanceReportEmails:
      raw?.performanceReportEmails !== undefined
        ? Boolean(raw.performanceReportEmails)
        : DEFAULT_PREFERENCES.performanceReportEmails,
  };
}

// GET /api/notifications/status - Safe SMTP readiness check (never exposes credentials)
router.get("/status", protect, async (req, res) => {
  return res.json({
    smtpConfigured: isSmtpConfigured(),
  });
});

// GET /api/notifications/preferences - Fetch authenticated user's notification preferences
router.get("/preferences", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("notificationPreferences")
      .lean();
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({
      preferences: sanitizePreferences(user.notificationPreferences),
      smtpConfigured: isSmtpConfigured(),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load notification preferences",
    });
  }
});

// PUT /api/notifications/preferences - Update authenticated user's notification preferences
router.put("/preferences", protect, async (req, res) => {
  try {
    const allowedKeys = [
      "emailNotifications",
      "interviewResultEmails",
      "learningRoadmapEmails",
      "performanceReportEmails",
    ];

    const updates = {};
    for (const key of allowedKeys) {
      if (req.body && Object.prototype.hasOwnProperty.call(req.body, key)) {
        if (typeof req.body[key] !== "boolean") {
          return res.status(400).json({
            message: `Invalid value for ${key}. Must be a boolean.`,
          });
        }
        updates[`notificationPreferences.${key}`] = req.body[key];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No valid notification preference fields provided.",
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true }
    )
      .select("notificationPreferences")
      .lean();

    if (!updatedUser) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.json({
      message: "Notification preferences updated successfully.",
      preferences: sanitizePreferences(updatedUser.notificationPreferences),
      smtpConfigured: isSmtpConfigured(),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to update notification preferences",
    });
  }
});

module.exports = router;
