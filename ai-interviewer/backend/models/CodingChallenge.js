const mongoose = require("mongoose");

const testCaseSchema = new mongoose.Schema(
  {
    input: { type: String, default: "" },
    expectedOutput: { type: String, required: true },
    isHidden: { type: Boolean, default: false },
  },
  { _id: false }
);

const codingChallengeSchema = new mongoose.Schema(
  {
    challengeId: {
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
    title: { type: String, required: true },
    difficulty: { type: String, default: "Medium" },
    topic: { type: String, default: "" },
    question: { type: String, required: true },
    constraints: [{ type: String }],
    examples: [{ type: mongoose.Schema.Types.Mixed }],
    testCases: {
      type: [testCaseSchema],
      default: [],
    },
    starterCode: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    resumeBased: { type: Boolean, default: false },
    createdAt: {
      type: Date,
      default: Date.now,
      expires: 60 * 60 * 24 * 7,
    },
  },
  { _id: true }
);

const CodingChallenge =
  mongoose.models.CodingChallenge ||
  mongoose.model("CodingChallenge", codingChallengeSchema);

module.exports = CodingChallenge;

