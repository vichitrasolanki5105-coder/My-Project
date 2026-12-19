const mongoose = require("mongoose");

const resumeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    uploadId: {
      type: String,
    },
    fileName: {
      type: String,
      required: true,
    },
    extractedText: {
      type: String,
      required: true,
    },
    skills: [String],
    education: [String],
    projects: [String],
    experience: [String],
  },
  { timestamps: true }
);

const Resume =
  mongoose.models.Resume || mongoose.model("Resume", resumeSchema);

module.exports = Resume;

