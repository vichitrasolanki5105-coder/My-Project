const mongoose = require("mongoose");

const managedTestCaseSchema = new mongoose.Schema(
  {
    input: { type: String, default: "" },
    expectedOutput: { type: String, required: true },
    isHidden: { type: Boolean, default: false },
  },
  { _id: false }
);

const managedExampleSchema = new mongoose.Schema(
  {
    input: { type: String, default: "" },
    output: { type: String, default: "" },
    explanation: { type: String, default: "" },
  },
  { _id: false }
);

const managedQuestionSchema = new mongoose.Schema(
  {
    questionType: {
      type: String,
      enum: ["mcq", "coding"],
      required: true,
      index: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      default: "Medium",
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },

    // ===== MCQ Fields =====
    question: { type: String, default: "", trim: true },
    options: { type: [String], default: [] },
    correctIndex: { type: Number, default: 0, min: 0, max: 3 },
    explanation: { type: String, default: "", trim: true },

    // ===== Coding Fields =====
    title: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    language: { type: String, default: "javascript", trim: true },
    constraints: { type: [String], default: [] },
    examples: { type: [managedExampleSchema], default: [] },
    starterCode: { type: mongoose.Schema.Types.Mixed, default: {} },
    testCases: { type: [managedTestCaseSchema], default: [] },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

managedQuestionSchema.index({ questionType: 1, category: 1, difficulty: 1 });

module.exports =
  mongoose.models.ManagedQuestion ||
  mongoose.model("ManagedQuestion", managedQuestionSchema);
