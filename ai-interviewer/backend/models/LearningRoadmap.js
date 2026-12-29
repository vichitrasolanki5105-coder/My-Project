const mongoose = require("mongoose");

const roadmapTopicSchema = new mongoose.Schema(
  {
    topicId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    level: {
      type: String,
      enum: ["Beginner", "Intermediate", "Advanced"],
      default: "Beginner",
    },
    order: { type: Number, default: 1 },
    status: {
      type: String,
      enum: ["pending", "in_progress", "completed"],
      default: "pending",
    },
    progressPct: { type: Number, default: 0, min: 0, max: 100 },
    recommendedNext: { type: String, default: "" },
    dailyTarget: { type: String, default: "" },
    practiceRecommendations: [{ type: String }],
    codingRecommendations: [{ type: String }],
    revisionSuggestions: [{ type: String }],
    sourceAccuracyPct: { type: Number, default: null },
    completedAt: { type: Date, default: null },
  },
  { _id: false }
);

const learningRoadmapSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    targetRole: { type: String, default: "Full Stack Developer" },
    generatedWithAI: { type: Boolean, default: false },
    analysis: {
      hasHistory: { type: Boolean, default: false },
      totalInterviewsAnalyzed: { type: Number, default: 0 },
      totalPracticeSessionsAnalyzed: { type: Number, default: 0 },
      mcqAveragePct: { type: Number, default: null },
      codingAveragePct: { type: Number, default: null },
      voiceWrittenAveragePct: { type: Number, default: null },
      strongTopics: [{ type: String }],
      weakTopics: [{ type: String }],
      needsImprovement: [{ type: String }],
      frequentMistakes: [{ type: String }],
      summary: { type: String, default: "" },
      nextTopic: { type: String, default: "" },
      reviseTopic: { type: String, default: "" },
      codingFocus: { type: String, default: "" },
      attentionArea: { type: String, default: "" },
    },
    dailyPlan: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    topics: {
      type: [roadmapTopicSchema],
      default: [],
    },
    overallProgressPct: { type: Number, default: 0, min: 0, max: 100 },
    completedCount: { type: Number, default: 0 },
    pendingCount: { type: Number, default: 0 },
    lastGeneratedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const LearningRoadmap =
  mongoose.models.LearningRoadmap ||
  mongoose.model("LearningRoadmap", learningRoadmapSchema);

module.exports = LearningRoadmap;
