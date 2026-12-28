const mongoose = require("mongoose");

const mcqQuestionItemSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true },
    questionId: { type: String, required: true },
    question: { type: String, required: true },
    topic: { type: String, default: "" },
    difficulty: { type: String, default: "Medium" },
    options: [{ type: String }],
    correctIndex: { type: Number, required: true, min: 0, max: 3 },
    explanation: { type: String, default: "" },
    sourceType: {
      type: String,
      enum: ["resume", "topic", ""],
      default: "",
    },
  },
  { _id: false }
);

const voiceWrittenItemSchema = new mongoose.Schema(
  {
    index: { type: Number, required: true },
    question: { type: String, required: true },
    topic: { type: String, default: "" },
    category: { type: String, default: "Technical" },
    difficulty: { type: String, default: "Medium" },
    sourceType: {
      type: String,
      enum: ["resume", "topic", ""],
      default: "",
    },
    answer: { type: String, default: "" },
    answerMethod: {
      type: String,
      enum: ["text", "voice", "mixed", ""],
      default: "",
    },
    answered: { type: Boolean, default: false },
    answeredAt: { type: Date, default: null },
    score: { type: Number, default: 0 },
    feedback: { type: String, default: "" },
    relevance: { type: String, default: "" },
    clarity: { type: String, default: "" },
    communication: { type: String, default: "" },
    completeness: { type: String, default: "" },
    strengths: [{ type: String }],
    improvements: [{ type: String }],
    improvedAnswer: { type: String, default: "" },
  },
  { _id: false }
);

const assessmentSessionSchema = new mongoose.Schema(
  {
    assessmentId: {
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
    role: { type: String, required: true, trim: true },
    mockMode: {
      type: String,
      enum: ["resume", "topic", "combined"],
      default: "combined",
    },
    selectedTopics: {
      type: [String],
      default: [],
    },
    difficulty: { type: String, default: "Medium" },
    codingLanguage: { type: String, default: "javascript" },
    questionTimeLimitSeconds: { type: Number, default: 300 },
    resumeUsed: { type: Boolean, default: false },
    resumeRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Resume",
      default: null,
    },
    resumeFileName: { type: String, default: "" },
    resumeSkills: [{ type: String }],
    resumeProjects: [{ type: String }],
    codingNotice: { type: String, default: "" },
    generatedWithAI: { type: Boolean, default: false },
    currentStage: {
      type: String,
      enum: ["mcq", "coding", "voice_written", "completed"],
      default: "mcq",
      index: true,
    },
    exited: { type: Boolean, default: false, index: true },
    completedInterviewId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Interview",
      default: null,
    },
    mcq: {
      questions: { type: [mcqQuestionItemSchema], default: [] },
      answers: { type: [Number], default: [] },
      currentQuestionIndex: { type: Number, default: 0 },
      questionDurationSeconds: { type: Number, default: 60 },
      questionDeadlines: { type: [Date], default: [] },
      submitted: { type: Boolean, default: false },
      locked: { type: Boolean, default: false },
      submittedAt: { type: Date, default: null },
      totalQuestions: { type: Number, default: 0 },
      correctCount: { type: Number, default: 0 },
      incorrectCount: { type: Number, default: 0 },
      score: { type: Number, default: 0 },
    },
    coding: {
      codingSessionId: { type: String, default: "" },
      startedAt: { type: Date, default: null },
      overallDeadlineAt: { type: Date, default: null },
      totalDurationSeconds: { type: Number, default: 3600 },
      submitted: { type: Boolean, default: false },
      locked: { type: Boolean, default: false },
      submittedAt: { type: Date, default: null },
      totalQuestions: { type: Number, default: 0 },
      passedTests: { type: Number, default: 0 },
      failedTests: { type: Number, default: 0 },
      totalTests: { type: Number, default: 0 },
      score: { type: Number, default: 0 },
      questionResults: { type: [mongoose.Schema.Types.Mixed], default: [] },
    },
    voiceWritten: {
      questions: { type: [voiceWrittenItemSchema], default: [] },
      currentQuestionIndex: { type: Number, default: 0 },
      questionDurationSeconds: { type: Number, default: 120 },
      questionDeadlines: { type: [Date], default: [] },
      submitted: { type: Boolean, default: false },
      locked: { type: Boolean, default: false },
      submittedAt: { type: Date, default: null },
      totalQuestions: { type: Number, default: 0 },
      answeredCount: { type: Number, default: 0 },
      score: { type: Number, default: 0 },
      communicationFeedback: { type: String, default: "" },
      technicalFeedback: { type: String, default: "" },
      strengths: [{ type: String }],
      improvements: [{ type: String }],
    },
    finalResult: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      expires: 60 * 60 * 24 * 14,
    },
  },
  { timestamps: true }
);

const AssessmentSession =
  mongoose.models.AssessmentSession ||
  mongoose.model("AssessmentSession", assessmentSessionSchema);

module.exports = AssessmentSession;
