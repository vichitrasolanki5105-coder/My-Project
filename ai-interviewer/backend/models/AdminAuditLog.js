const mongoose = require("mongoose");

const adminAuditLogSchema = new mongoose.Schema(
  {
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    adminEmail: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true },
    targetType: {
      type: String,
      enum: ["user", "question", "feedback", "roadmap", "system"],
      required: true,
    },
    targetId: { type: String, default: "" },
    summary: { type: String, default: "", trim: true },
  },
  { timestamps: true }
);

adminAuditLogSchema.index({ createdAt: -1 });

module.exports =
  mongoose.models.AdminAuditLog ||
  mongoose.model("AdminAuditLog", adminAuditLogSchema);
