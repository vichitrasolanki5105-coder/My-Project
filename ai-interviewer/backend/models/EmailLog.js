const mongoose = require("mongoose");

const emailLogSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    emailType: {
      type: String,
      required: true,
      enum: [
        "welcome",
        "interview_completion",
        "performance_report",
        "learning_roadmap",
        "password_reset",
      ],
    },
    eventKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    recipient: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    subject: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["pending", "sent", "failed", "skipped"],
      default: "pending",
    },
    messageId: {
      type: String,
      default: "",
    },
    error: {
      type: String,
      default: "",
    },
    sentAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

emailLogSchema.index({ user: 1, createdAt: -1 });

module.exports =
  mongoose.models.EmailLog || mongoose.model("EmailLog", emailLogSchema);
