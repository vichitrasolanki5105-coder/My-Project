const mongoose = require("mongoose");

const questionStateSchema = new mongoose.Schema(
  {
    questionIndex: { type: Number, required: true },
    questionId: { type: String, required: true },
    title: { type: String, default: "" },
    difficulty: { type: String, default: "Medium" },
    topic: { type: String, default: "" },
    question: { type: String, default: "" },
    constraints: [{ type: String }],
    examples: [{ type: mongoose.Schema.Types.Mixed }],
    sampleTestCases: [{ type: mongoose.Schema.Types.Mixed }],
    totalTestCasesCount: { type: Number, default: 10 },
    starterCode: { type: mongoose.Schema.Types.Mixed, default: {} },
    resumeBased: { type: Boolean, default: false },
    matchedSkills: [{ type: String }],
    startedAt: { type: Date, default: null },
    deadlineAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
    autoSubmitted: { type: Boolean, default: false },
    locked: { type: Boolean, default: false },
    submittedCode: { type: String, default: "" },
    language: { type: String, default: "" },
    executionStatus: { type: String, default: "" },
    compilationError: { type: String, default: "" },
    passedCount: { type: Number, default: 0 },
    totalCount: { type: Number, default: 0 },
    score: { type: Number, default: 0 },
    timeTakenSeconds: { type: Number, default: 0 },
    results: { type: [mongoose.Schema.Types.Mixed], default: [] },
    lastRunCode: { type: String, default: "" },
    lastRunLanguage: { type: String, default: "" },
    lastRunEvaluation: { type: mongoose.Schema.Types.Mixed, default: null },
    draftCode: { type: String, default: "" },
    draftLanguage: { type: String, default: "" },
  },
  { _id: false }
);

const codingSessionSchema = new mongoose.Schema(
  {
    sessionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    role: { type: String, default: "" },
    difficulty: { type: String, default: "Medium" },
    language: { type: String, default: "javascript" },
    questionTimeLimitSeconds: { type: Number, default: 300 },
    overallDeadlineAt: { type: Date, default: null },
    codingNotice: { type: String, default: "" },
    resumeUsed: { type: Boolean, default: false },
    resumeRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Resume",
      default: null,
    },
    resumeFileName: { type: String, default: "" },
    skillsMatched: [{ type: String }],
    projectsMatched: [{ type: String }],
    generatedWithAI: { type: Boolean, default: false },
    completed: { type: Boolean, default: false, index: true },
    exited: { type: Boolean, default: false, index: true },
    completedInterviewId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Interview",
      default: null,
    },
    questions: {
      type: [questionStateSchema],
      default: [],
    },
    createdAt: {
      type: Date,
      default: Date.now,
      expires: 60 * 60 * 24 * 7,
    },
  },
  { timestamps: true }
);

const CodingSession =
  mongoose.models.CodingSession ||
  mongoose.model("CodingSession", codingSessionSchema);

module.exports = CodingSession;
