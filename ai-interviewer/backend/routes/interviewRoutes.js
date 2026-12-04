const express = require("express");
const router = express.Router();
const Interview = require("../models/Interview");
const { protect } = require("../middleware/authMiddleware");
const { getQuestionsForSetup } = require("../data/questionBank");

// POST /api/interviews/setup - Configure session & return tailored questions
router.post("/setup", protect, async (req, res) => {
  try {
    const role = String(req.body?.role || "Frontend Developer").trim();
    const type = String(req.body?.type || "Technical").trim();
    const difficulty = String(req.body?.difficulty || "Medium").trim();
    const totalQuestions = Math.min(
      Math.max(Number(req.body?.questions || req.body?.totalQuestions || 10), 1),
      20
    );

    const questionList = getQuestionsForSetup({
      role,
      type,
      difficulty,
      totalQuestions,
    });

    return res.json({
      config: {
        role,
        type,
        difficulty,
        questions: String(questionList.length),
        totalQuestions: questionList.length,
      },
      questionList,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to initialize interview setup",
    });
  }
});

// POST /api/interviews - Save completed interview for authenticated user
router.post("/", protect, async (req, res) => {
  try {
    const {
      role,
      type,
      difficulty,
      totalQuestions,
      score,
      performance,
      responses,
      date,
    } = req.body || {};

    if (!role || !type || !difficulty || score === undefined) {
      return res.status(400).json({
        message: "Missing required interview details",
      });
    }

    const numericScore = Math.min(Math.max(Number(score) || 0, 0), 100);
    const numericCount = Math.max(Number(totalQuestions) || 1, 1);

    const interview = await Interview.create({
      user: req.user._id,
      role: String(role).trim(),
      type: String(type).trim(),
      difficulty: String(difficulty).trim(),
      totalQuestions: numericCount,
      score: numericScore,
      performance:
        String(performance || "").trim() ||
        (numericScore >= 80
          ? "Excellent"
          : numericScore >= 60
          ? "Good"
          : numericScore >= 40
          ? "Average"
          : "Keep Practicing"),
      responses: Array.isArray(responses) ? responses : [],
      date: date ? new Date(date) : new Date(),
    });

    return res.status(201).json({
      message: "Interview saved successfully",
      interview: {
        id: interview._id,
        role: interview.role,
        type: interview.type,
        difficulty: interview.difficulty,
        totalQuestions: interview.totalQuestions,
        score: interview.score,
        performance: interview.performance,
        responses: interview.responses,
        date: interview.date,
        createdAt: interview.createdAt,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to save interview",
    });
  }
});

// GET /api/interviews/dashboard - Get authenticated user info, stats, and history
router.get("/dashboard", protect, async (req, res) => {
  try {
    const interviews = await Interview.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    const totalInterviews = interviews.length;
    const avgScorePct =
      totalInterviews > 0
        ? interviews.reduce((sum, item) => sum + Number(item.score || 0), 0) /
          totalInterviews
        : 0;
    const bestScorePct =
      totalInterviews > 0
        ? Math.max(...interviews.map((item) => Number(item.score || 0)))
        : 0;
    const totalQuestionsAnswered = interviews.reduce(
      (sum, item) => sum + Number(item.totalQuestions || 0),
      0
    );

    const formattedInterviews = interviews.map((item) => ({
      id: item._id,
      role: item.role,
      type: item.type,
      difficulty: item.difficulty,
      totalQuestions: item.totalQuestions,
      score: item.score,
      performance: item.performance,
      responses: item.responses || [],
      date: item.date || item.createdAt,
    }));

    return res.json({
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
      },
      stats: {
        totalInterviews,
        avgScoreOutOf10: Number((avgScorePct / 10).toFixed(1)),
        bestScorePct: Math.round(bestScorePct),
        hoursPracticed:
          totalInterviews > 0
            ? Number(Math.max(0.2, (totalQuestionsAnswered * 4) / 60).toFixed(1))
            : 0,
      },
      interviews: formattedInterviews,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch dashboard data",
    });
  }
});

// GET /api/interviews - Get authenticated user's interview history
router.get("/", protect, async (req, res) => {
  try {
    const interviews = await Interview.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      interviews: interviews.map((item) => ({
        id: item._id,
        role: item.role,
        type: item.type,
        difficulty: item.difficulty,
        totalQuestions: item.totalQuestions,
        score: item.score,
        performance: item.performance,
        responses: item.responses || [],
        date: item.date || item.createdAt,
      })),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch interview history",
    });
  }
});

// DELETE /api/interviews/:id - Delete a user-owned interview record
router.delete("/:id", protect, async (req, res) => {
  try {
    const deleted = await Interview.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({
        message: "Interview record not found",
      });
    }

    return res.json({ message: "Interview deleted successfully" });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to delete interview",
    });
  }
});

module.exports = router;
