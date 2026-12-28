const mongoose = require("mongoose");

const practiceQuestionSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true, unique: true, index: true },
    type: {
      type: String,
      enum: ["mcq", "coding"],
      required: true,
      index: true,
    },
    topic: { type: String, required: true, trim: true, index: true },
    category: { type: String, default: "Core CS" },
    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      default: "Medium",
      index: true,
    },
    question: { type: String, required: true },
    options: [{ type: String }],
    correctIndex: { type: Number, min: 0, max: 3 },
    explanation: { type: String, default: "" },
    // Coding metadata
    title: { type: String, default: "" },
    inputFormat: { type: String, default: "" },
    outputFormat: { type: String, default: "" },
    constraints: [{ type: String }],
    examples: [{ type: mongoose.Schema.Types.Mixed }],
    testCases: [{ type: mongoose.Schema.Types.Mixed }],
    starterCode: { type: mongoose.Schema.Types.Mixed, default: {} },
    source: { type: String, enum: ["ai", "bank"], default: "bank" },
  },
  { timestamps: true }
);

const practiceSessionSchema = new mongoose.Schema(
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
    practiceType: {
      type: String,
      enum: ["mcq", "coding", "personalized"],
      required: true,
      index: true,
    },
    topic: { type: String, required: true, trim: true, index: true },
    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard", "Mixed"],
      default: "Mixed",
      index: true,
    },
    timerSecondsPerQuestion: { type: Number, default: 0 },
    language: { type: String, default: "javascript" },
    totalQuestions: { type: Number, default: 0 },
    attemptedQuestions: { type: Number, default: 0 },
    correctCount: { type: Number, default: 0 },
    incorrectCount: { type: Number, default: 0 },
    unansweredCount: { type: Number, default: 0 },
    accuracyPct: { type: Number, default: 0 },
    score: { type: Number, default: 0 },
    pointsEarned: { type: Number, default: 0 },
    timeTakenSeconds: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["in_progress", "completed"],
      default: "in_progress",
      index: true,
    },
    questions: { type: [mongoose.Schema.Types.Mixed], default: [] },
    answers: { type: [Number], default: [] },
    submittedCode: { type: String, default: "" },
    executionSummary: { type: mongoose.Schema.Types.Mixed, default: null },
    aiFeedback: { type: mongoose.Schema.Types.Mixed, default: null },
    generatedWithAI: { type: Boolean, default: false },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const practiceSubmissionSchema = new mongoose.Schema(
  {
    submissionId: { type: String, required: true, unique: true, index: true },
    sessionId: { type: String, required: true, index: true },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    practiceType: {
      type: String,
      enum: ["mcq", "coding"],
      required: true,
    },
    topic: { type: String, required: true, index: true },
    difficulty: { type: String, default: "Medium" },
    questionId: { type: String, default: "" },
    questionTitle: { type: String, default: "" },
    selectedOption: { type: Number, default: null },
    isCorrect: { type: Boolean, default: false },
    submittedCode: { type: String, default: "" },
    language: { type: String, default: "" },
    passedTests: { type: Number, default: 0 },
    failedTests: { type: Number, default: 0 },
    totalTests: { type: Number, default: 0 },
    executionStatus: { type: String, default: "" },
    executionTime: { type: String, default: null },
    score: { type: Number, default: 0 },
    aiFeedback: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

const topicStatSchema = new mongoose.Schema(
  {
    topic: { type: String, required: true },
    mcqAttempted: { type: Number, default: 0 },
    mcqCorrect: { type: Number, default: 0 },
    codingAttempted: { type: Number, default: 0 },
    codingSolved: { type: Number, default: 0 },
    totalPoints: { type: Number, default: 0 },
    lastPracticedAt: { type: Date, default: null },
  },
  { _id: false }
);

const practiceProgressSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    completedSessions: { type: Number, default: 0 },
    mcqSessionsCompleted: { type: Number, default: 0 },
    codingSessionsCompleted: { type: Number, default: 0 },
    totalMcqAttempted: { type: Number, default: 0 },
    totalMcqCorrect: { type: Number, default: 0 },
    totalCodingAttempted: { type: Number, default: 0 },
    totalCodingSolved: { type: Number, default: 0 },
    mcqScoreSum: { type: Number, default: 0 },
    codingScoreSum: { type: Number, default: 0 },
    totalPoints: { type: Number, default: 0 },
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    lastActivityDate: { type: String, default: "" }, // YYYY-MM-DD UTC
    activityDates: { type: [String], default: [] },
    topicStats: { type: [topicStatSchema], default: [] },
  },
  { timestamps: true }
);

const PracticeQuestion =
  mongoose.models.PracticeQuestion ||
  mongoose.model("PracticeQuestion", practiceQuestionSchema);

const PracticeSession =
  mongoose.models.PracticeSession ||
  mongoose.model("PracticeSession", practiceSessionSchema);

const PracticeSubmission =
  mongoose.models.PracticeSubmission ||
  mongoose.model("PracticeSubmission", practiceSubmissionSchema);

const PracticeProgress =
  mongoose.models.PracticeProgress ||
  mongoose.model("PracticeProgress", practiceProgressSchema);

module.exports = {
  PracticeQuestion,
  PracticeSession,
  PracticeSubmission,
  PracticeProgress,
};
