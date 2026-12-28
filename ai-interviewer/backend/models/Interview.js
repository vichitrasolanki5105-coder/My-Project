const mongoose = require("mongoose");

const testResultSchema = new mongoose.Schema(
  {
    testCaseIndex: { type: Number },
    isHidden: { type: Boolean, default: false },
    input: { type: String, default: "" },
    expectedOutput: { type: String, default: "" },
    actualOutput: { type: String, default: "" },
    passed: { type: Boolean, default: false },
    statusDescription: { type: String, default: "" },
    stderr: { type: String, default: "" },
    time: { type: String, default: null },
    memory: { type: Number, default: null },
  },
  { _id: false }
);

const responseItemSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    questionTitle: { type: String, default: "" },
    topic: { type: String, default: "" },
    difficulty: { type: String, default: "" },
    answer: { type: String, default: "" },
    language: { type: String, default: "" },
    submittedCode: { type: String, default: "" },
    executionStatus: { type: String, default: "" },
    compilationError: { type: String, default: "" },
    passedTests: { type: Number, default: 0 },
    totalTests: { type: Number, default: 0 },
    testResults: {
      type: [testResultSchema],
      default: [],
    },
    timeComplexity: { type: String, default: "" },
    spaceComplexity: { type: String, default: "" },
    score: { type: Number, required: true, min: 0, max: 100 },
    wordCount: { type: Number, default: 0 },
    feedback: { type: String, default: "" },
    strengths: [{ type: String }],
    improvements: [{ type: String }],

    // AI Improved Answer
    improvedAnswer: {
      type: String,
      default: "",
    },
    timeTakenSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: false }
);

const aiFeedbackSchema = new mongoose.Schema(
  {
    overallScore: {
      type: Number,
      min: 0,
      max: 100,
    },
    summary: {
      type: String,
      default: "",
    },
    strengths: [{ type: String }],
    weaknesses: [{ type: String }],
    suggestions: [{ type: String }],
    generatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const interviewSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    role: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      trim: true,
    },
    difficulty: {
      type: String,
      required: true,
      trim: true,
    },
    interviewMode: {
      type: String,
      enum: ["text", "voice", "coding", "assessment"],
      default: "text",
      trim: true,
    },
    mockMode: {
      type: String,
      enum: ["resume", "topic", "combined", ""],
      default: "",
      trim: true,
    },
    selectedTopics: {
      type: [String],
      default: [],
    },
    assessmentId: {
      type: String,
      default: "",
      trim: true,
    },
    stageReport: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    codingLanguage: {
      type: String,
      default: "",
      trim: true,
    },
    resumeRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Resume",
      default: null,
    },
    resumeFileName: {
      type: String,
      default: "",
      trim: true,
    },
    questionTimeLimitSeconds: {
      type: Number,
      default: 120,
      min: 0,
    },
    totalDurationSeconds: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalQuestions: {
      type: Number,
      required: true,
      min: 1,
    },
    score: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    performance: {
      type: String,
      required: true,
      trim: true,
    },
    responses: {
      type: [responseItemSchema],
      default: [],
    },

    // Complete AI Feedback
    aiFeedback: {
      type: aiFeedbackSchema,
      default: null,
    },

    date: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

const Interview = mongoose.model("Interview", interviewSchema);

module.exports = Interview;