const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const User = require("../models/user");
const Interview = require("../models/Interview");
const { PracticeSession, PracticeProgress } = require("../models/PracticeModels");
const LearningRoadmap = require("../models/LearningRoadmap");
const ManagedQuestion = require("../models/ManagedQuestion");
const Feedback = require("../models/Feedback");
const AdminAuditLog = require("../models/AdminAuditLog");
const Resume = require("../models/Resume");
const EmailLog = require("../models/EmailLog");
const { CODING_QUESTIONS } = require("../data/codingQuestions");
const { protect, requireAdmin } = require("../middleware/authMiddleware");

// Strictly protect ALL admin routes with JWT + server-side admin role verification
router.use(protect, requireAdmin);

async function logAdminAction(req, { action, targetType, targetId = "", summary = "" }) {
  try {
    await AdminAuditLog.create({
      admin: req.user._id,
      adminEmail: req.user.email,
      action,
      targetType,
      targetId: String(targetId || ""),
      summary: String(summary || "").slice(0, 300),
    });
  } catch (err) {
    console.warn("[AdminAudit] Failed to record audit log:", err?.message);
  }
}

function escapeRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parsePagination(query, defaultLimit = 12) {
  const page = Math.max(1, parseInt(query?.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query?.limit, 10) || defaultLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

function validateQuestionPayload(body) {
  const questionType = String(body?.questionType || "").toLowerCase().trim();
  const category = String(body?.category || "").trim();
  const difficulty = ["Easy", "Medium", "Hard"].includes(body?.difficulty)
    ? body.difficulty
    : "Medium";
  const isActive = body?.isActive !== undefined ? Boolean(body.isActive) : true;

  if (!["mcq", "coding"].includes(questionType)) {
    return { error: "Question type must be 'mcq' or 'coding'." };
  }
  if (!category) {
    return { error: "Category is required." };
  }

  if (questionType === "mcq") {
    const question = String(body?.question || "").trim();
    const rawOptions = Array.isArray(body?.options) ? body.options : [];
    const options = rawOptions.map((o) => String(o || "").trim()).filter(Boolean);
    const correctIndex = Number(body?.correctIndex);
    const explanation = String(body?.explanation || "").trim();

    if (!question) {
      return { error: "MCQ question text is required." };
    }
    if (options.length !== 4) {
      return { error: "MCQ must include exactly 4 non-empty options." };
    }
    if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) {
      return { error: "Correct answer index must be between 0 and 3." };
    }

    return {
      data: {
        questionType: "mcq",
        category,
        difficulty,
        isActive,
        question,
        options,
        correctIndex,
        explanation,
      },
    };
  }

  // Coding question validation
  const title = String(body?.title || "").trim();
  const description = String(body?.description || "").trim();
  const language = String(body?.language || "javascript").trim().toLowerCase();
  const constraints = Array.isArray(body?.constraints)
    ? body.constraints.map((c) => String(c || "").trim()).filter(Boolean)
    : typeof body?.constraints === "string"
    ? body.constraints
        .split("\n")
        .map((c) => c.trim())
        .filter(Boolean)
    : [];

  const examples = Array.isArray(body?.examples)
    ? body.examples
        .map((ex) => ({
          input: String(ex?.input || "").trim(),
          output: String(ex?.output || "").trim(),
          explanation: String(ex?.explanation || "").trim(),
        }))
        .filter((ex) => ex.input || ex.output)
    : [];

  const testCases = Array.isArray(body?.testCases)
    ? body.testCases
        .map((tc) => ({
          input: String(tc?.input ?? ""),
          expectedOutput: String(tc?.expectedOutput ?? "").trim(),
          isHidden: Boolean(tc?.isHidden),
        }))
        .filter((tc) => tc.expectedOutput.length > 0)
    : [];

  if (!title) {
    return { error: "Coding question title is required." };
  }
  if (!description) {
    return { error: "Coding question description is required." };
  }
  if (testCases.length === 0) {
    return { error: "At least one test case with expected output is required." };
  }

  return {
    data: {
      questionType: "coding",
      category,
      difficulty,
      isActive,
      title,
      description,
      language,
      constraints,
      examples,
      starterCode:
        body?.starterCode && typeof body.starterCode === "object"
          ? body.starterCode
          : {},
      testCases,
    },
  };
}

// ============================================================
// 1. OVERVIEW / DASHBOARD STATS
// ============================================================
router.get("/overview", async (req, res) => {
  try {
    const [
      totalUsers,
      totalInterviews,
      totalPracticeSessions,
      managedMcqCount,
      managedCodingCount,
      totalRoadmapUsers,
      pendingFeedbackCount,
      recentUsers,
      recentInterviews,
      scoreAgg,
      modeAgg,
    ] = await Promise.all([
      User.countDocuments(),
      Interview.countDocuments(),
      PracticeSession.countDocuments({ status: "completed" }),
      ManagedQuestion.countDocuments({ questionType: "mcq" }),
      ManagedQuestion.countDocuments({ questionType: "coding" }),
      LearningRoadmap.countDocuments(),
      Feedback.countDocuments({ status: "pending" }),
      User.find()
        .sort({ createdAt: -1 })
        .limit(6)
        .select("name email role isActive createdAt")
        .lean(),
      Interview.find()
        .sort({ createdAt: -1 })
        .limit(6)
        .populate("user", "name email")
        .select("role type interviewMode difficulty score performance date createdAt user")
        .lean(),
      Interview.aggregate([
        {
          $group: {
            _id: null,
            avgScore: { $avg: "$score" },
            maxScore: { $max: "$score" },
          },
        },
      ]),
      Interview.aggregate([
        {
          $group: {
            _id: { $ifNull: ["$interviewMode", "text"] },
            count: { $sum: 1 },
            avgScore: { $avg: "$score" },
          },
        },
      ]),
    ]);

    const avgPlatformScore = scoreAgg[0]?.avgScore
      ? Math.round(scoreAgg[0].avgScore)
      : 0;
    const bestPlatformScore = scoreAgg[0]?.maxScore
      ? Math.round(scoreAgg[0].maxScore)
      : 0;

    return res.json({
      stats: {
        totalUsers,
        totalInterviews,
        totalPracticeSessions,
        totalMcqQuestions: managedMcqCount,
        totalCodingQuestions: managedCodingCount + CODING_QUESTIONS.length,
        managedCodingQuestions: managedCodingCount,
        builtInCodingQuestions: CODING_QUESTIONS.length,
        totalRoadmapUsers,
        pendingFeedbackCount,
        avgPlatformScore,
        bestPlatformScore,
      },
      modeBreakdown: modeAgg.map((m) => ({
        mode: m._id,
        count: m.count,
        avgScore: Math.round(m.avgScore || 0),
      })),
      recentUsers: recentUsers.map((u) => ({
        id: u._id,
        name: u.name,
        email: u.email,
        role: u.role || "user",
        isActive: u.isActive !== false,
        createdAt: u.createdAt,
      })),
      recentInterviews: recentInterviews.map((iv) => ({
        id: iv._id,
        userName: iv.user?.name || "Unknown User",
        userEmail: iv.user?.email || "",
        role: iv.role,
        interviewMode: iv.interviewMode || "text",
        difficulty: iv.difficulty,
        score: iv.score,
        performance: iv.performance,
        date: iv.date || iv.createdAt,
      })),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load admin overview.",
    });
  }
});

// ============================================================
// 2. USER MANAGEMENT
// ============================================================
router.get("/users", async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 10);
    const search = String(req.query?.search || "").trim();
    const filter = {};
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ name: rx }, { email: rx }];
    }

    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select("name email role isActive createdAt")
        .lean(),
    ]);

    const userIds = users.map((u) => u._id);
    const interviewStats = await Interview.aggregate([
      { $match: { user: { $in: userIds } } },
      {
        $group: {
          _id: "$user",
          count: { $sum: 1 },
          avgScore: { $avg: "$score" },
          lastInterviewAt: { $max: "$date" },
        },
      },
    ]);
    const statsMap = new Map(interviewStats.map((s) => [String(s._id), s]));

    return res.json({
      users: users.map((u) => {
        const st = statsMap.get(String(u._id));
        return {
          id: u._id,
          name: u.name,
          email: u.email,
          role: u.role || "user",
          isActive: u.isActive !== false,
          createdAt: u.createdAt,
          interviewsCount: st?.count || 0,
          avgScore: st ? Math.round(st.avgScore || 0) : 0,
          lastInterviewAt: st?.lastInterviewAt || null,
        };
      }),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch users.",
    });
  }
});

router.get("/users/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid user ID." });
    }

    const [user, interviews, roadmap, practiceProgress] = await Promise.all([
      User.findById(userId)
        .select("name email role isActive createdAt notificationPreferences")
        .lean(),
      Interview.find({ user: userId })
        .sort({ date: -1, createdAt: -1 })
        .limit(20)
        .select("role type interviewMode difficulty score performance date totalQuestions")
        .lean(),
      LearningRoadmap.findOne({ user: userId })
        .select("targetRole overallProgressPct completedCount pendingCount lastGeneratedAt")
        .lean(),
      PracticeProgress.findOne({ user: userId })
        .select("completedSessions totalPoints currentStreak")
        .lean(),
    ]);

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    return res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role || "user",
        isActive: user.isActive !== false,
        createdAt: user.createdAt,
      },
      interviews: interviews.map((iv) => ({
        id: iv._id,
        role: iv.role,
        type: iv.type,
        interviewMode: iv.interviewMode || "text",
        difficulty: iv.difficulty,
        score: iv.score,
        performance: iv.performance,
        totalQuestions: iv.totalQuestions,
        date: iv.date,
      })),
      roadmap,
      practiceProgress,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch user profile.",
    });
  }
});

router.patch("/users/:userId/status", async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid user ID." });
    }
    if (typeof req.body?.isActive !== "boolean") {
      return res.status(400).json({ message: "isActive boolean is required." });
    }
    if (String(req.user._id) === String(userId) && !req.body.isActive) {
      return res.status(400).json({
        message: "Admins cannot deactivate their own account.",
      });
    }

    const user = await User.findByIdAndUpdate(
      userId,
      { $set: { isActive: req.body.isActive } },
      { new: true }
    )
      .select("name email role isActive")
      .lean();

    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    await logAdminAction(req, {
      action: req.body.isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
      targetType: "user",
      targetId: user._id,
      summary: `${req.body.isActive ? "Activated" : "Deactivated"} account ${user.email}`,
    });

    return res.json({
      message: `User account ${req.body.isActive ? "activated" : "deactivated"}.`,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive !== false,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to update user status.",
    });
  }
});

router.delete("/users/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid user ID." });
    }
    if (String(req.user._id) === String(userId)) {
      return res.status(400).json({
        message: "Admins cannot delete their own account.",
      });
    }

    const target = await User.findById(userId).select("email role").lean();
    if (!target) {
      return res.status(404).json({ message: "User not found." });
    }

    await Promise.all([
      Interview.deleteMany({ user: userId }),
      LearningRoadmap.deleteMany({ user: userId }),
      PracticeSession.deleteMany({ user: userId }),
      PracticeProgress.deleteMany({ user: userId }),
      Resume.deleteMany({ user: userId }),
      EmailLog.deleteMany({ user: userId }),
      User.deleteOne({ _id: userId }),
    ]);

    await logAdminAction(req, {
      action: "USER_DELETED",
      targetType: "user",
      targetId: userId,
      summary: `Deleted user account ${target.email} and associated records`,
    });

    return res.json({ message: "User account deleted successfully." });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to delete user account.",
    });
  }
});

// ============================================================
// 3. QUESTION MANAGEMENT (MCQ & CODING)
// ============================================================
router.get("/questions", async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 12);
    const filter = {};

    const qType = String(req.query?.questionType || "").trim().toLowerCase();
    if (qType === "mcq" || qType === "coding") {
      filter.questionType = qType;
    }

    const category = String(req.query?.category || "").trim();
    if (category && category !== "All") {
      filter.category = new RegExp(`^${escapeRegex(category)}$`, "i");
    }

    const difficulty = String(req.query?.difficulty || "").trim();
    if (["Easy", "Medium", "Hard"].includes(difficulty)) {
      filter.difficulty = difficulty;
    }

    const search = String(req.query?.search || "").trim();
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ question: rx }, { title: rx }, { description: rx }, { category: rx }];
    }

    const [total, questions, categories] = await Promise.all([
      ManagedQuestion.countDocuments(filter),
      ManagedQuestion.find(filter)
        .sort({ updatedAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ManagedQuestion.distinct("category"),
    ]);

    return res.json({
      questions: questions.map((q) => ({
        ...q,
        id: q._id,
      })),
      categories: categories.filter(Boolean).sort(),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load questions.",
    });
  }
});

router.post("/questions", async (req, res) => {
  try {
    const { data, error } = validateQuestionPayload(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const created = await ManagedQuestion.create({
      ...data,
      createdBy: req.user._id,
      updatedBy: req.user._id,
    });

    await logAdminAction(req, {
      action: "QUESTION_CREATED",
      targetType: "question",
      targetId: created._id,
      summary: `Created ${created.questionType.toUpperCase()} question in ${created.category}: ${
        created.questionType === "mcq" ? created.question.slice(0, 80) : created.title
      }`,
    });

    return res.status(201).json({
      message: `${created.questionType.toUpperCase()} question created successfully.`,
      question: { ...created.toObject(), id: created._id },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to create question.",
    });
  }
});

router.put("/questions/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid question ID." });
    }

    const { data, error } = validateQuestionPayload(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const updated = await ManagedQuestion.findByIdAndUpdate(
      id,
      { $set: { ...data, updatedBy: req.user._id } },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ message: "Question not found." });
    }

    await logAdminAction(req, {
      action: "QUESTION_UPDATED",
      targetType: "question",
      targetId: updated._id,
      summary: `Updated ${updated.questionType.toUpperCase()} question in ${updated.category}: ${
        updated.questionType === "mcq" ? updated.question.slice(0, 80) : updated.title
      }`,
    });

    return res.json({
      message: "Question updated successfully. Completed interview records remain unchanged.",
      question: { ...updated, id: updated._id },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to update question.",
    });
  }
});

router.delete("/questions/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid question ID." });
    }

    const deleted = await ManagedQuestion.findByIdAndDelete(id).lean();
    if (!deleted) {
      return res.status(404).json({ message: "Question not found." });
    }

    await logAdminAction(req, {
      action: "QUESTION_DELETED",
      targetType: "question",
      targetId: id,
      summary: `Deleted ${deleted.questionType.toUpperCase()} question in ${deleted.category}`,
    });

    return res.json({ message: "Question deleted successfully." });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to delete question.",
    });
  }
});

// ============================================================
// 4. INTERVIEW MANAGEMENT
// ============================================================
router.get("/interviews", async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 12);
    const filter = {};

    const mode = String(req.query?.mode || "").trim().toLowerCase();
    if (["text", "voice", "coding", "assessment"].includes(mode)) {
      filter.interviewMode = mode;
    }

    if (req.query?.fromDate || req.query?.toDate) {
      filter.date = {};
      if (req.query.fromDate) {
        filter.date.$gte = new Date(req.query.fromDate);
      }
      if (req.query.toDate) {
        const end = new Date(req.query.toDate);
        end.setHours(23, 59, 59, 999);
        filter.date.$lte = end;
      }
    }

    const search = String(req.query?.search || "").trim();
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      const matchingUsers = await User.find({ $or: [{ name: rx }, { email: rx }] })
        .select("_id")
        .lean();
      filter.$or = [
        { role: rx },
        { user: { $in: matchingUsers.map((u) => u._id) } },
      ];
    }

    const [total, interviews] = await Promise.all([
      Interview.countDocuments(filter),
      Interview.find(filter)
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("user", "name email")
        .select(
          "role type interviewMode difficulty score performance totalQuestions stageReport date createdAt user"
        )
        .lean(),
    ]);

    return res.json({
      interviews: interviews.map((iv) => ({
        id: iv._id,
        userName: iv.user?.name || "Unknown User",
        userEmail: iv.user?.email || "",
        role: iv.role,
        type: iv.type,
        interviewMode: iv.interviewMode || "text",
        difficulty: iv.difficulty,
        score: iv.score,
        performance: iv.performance,
        totalQuestions: iv.totalQuestions,
        mcqScore: iv.stageReport?.mcq?.score ?? null,
        codingScore: iv.stageReport?.coding?.score ?? null,
        voiceWrittenScore: iv.stageReport?.voiceWritten?.score ?? null,
        date: iv.date || iv.createdAt,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch interviews.",
    });
  }
});

router.get("/interviews/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid interview ID." });
    }

    const iv = await Interview.findById(id)
      .populate("user", "name email")
      .lean();
    if (!iv) {
      return res.status(404).json({ message: "Interview not found." });
    }

    return res.json({
      interview: {
        id: iv._id,
        userName: iv.user?.name || "Unknown User",
        userEmail: iv.user?.email || "",
        role: iv.role,
        type: iv.type,
        interviewMode: iv.interviewMode || "text",
        difficulty: iv.difficulty,
        score: iv.score,
        performance: iv.performance,
        totalQuestions: iv.totalQuestions,
        totalDurationSeconds: iv.totalDurationSeconds || 0,
        stageReport: iv.stageReport || null,
        aiFeedback: iv.aiFeedback || null,
        date: iv.date || iv.createdAt,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch interview details.",
    });
  }
});

// ============================================================
// 5. LEARNING ROADMAP MANAGEMENT (privacy-safe aggregates)
// ============================================================
router.get("/roadmaps", async (req, res) => {
  try {
    const roadmaps = await LearningRoadmap.find()
      .select("targetRole overallProgressPct completedCount pendingCount topics lastGeneratedAt")
      .lean();

    const totalRoadmaps = roadmaps.length;
    const avgProgressPct =
      totalRoadmaps > 0
        ? Math.round(
            roadmaps.reduce((s, r) => s + (Number(r.overallProgressPct) || 0), 0) /
              totalRoadmaps
          )
        : 0;

    let totalLessons = 0;
    let completedLessons = 0;
    const topicAgg = new Map();

    for (const rm of roadmaps) {
      for (const t of rm.topics || []) {
        totalLessons += 1;
        if (t.status === "completed") completedLessons += 1;

        const key = String(t.name || "").trim();
        if (!key) continue;
        const curr = topicAgg.get(key) || {
          name: key,
          level: t.level || "Beginner",
          learners: 0,
          completed: 0,
          inProgress: 0,
          hasCachedLesson: 0,
        };
        curr.learners += 1;
        if (t.status === "completed") curr.completed += 1;
        else if (t.status === "in_progress") curr.inProgress += 1;
        if (t.lessonContent?.introduction) curr.hasCachedLesson += 1;
        topicAgg.set(key, curr);
      }
    }

    const topicStats = Array.from(topicAgg.values())
      .map((t) => ({
        ...t,
        completionRate:
          t.learners > 0 ? Math.round((t.completed / t.learners) * 100) : 0,
      }))
      .sort((a, b) => b.learners - a.learners);

    return res.json({
      summary: {
        totalRoadmaps,
        avgProgressPct,
        totalLessons,
        completedLessons,
        completionRatePct:
          totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0,
      },
      topicStats,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load roadmap statistics.",
    });
  }
});

// ============================================================
// 6. FEEDBACK MANAGEMENT
// ============================================================
router.get("/feedback", async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 12);
    const filter = {};

    const status = String(req.query?.status || "").trim().toLowerCase();
    if (status === "pending" || status === "reviewed") {
      filter.status = status;
    }

    const search = String(req.query?.search || "").trim();
    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ comment: rx }, { userName: rx }, { category: rx }];
    }

    const [total, items] = await Promise.all([
      Feedback.countDocuments(filter),
      Feedback.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return res.json({
      feedback: items.map((f) => ({ ...f, id: f._id })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load feedback.",
    });
  }
});

router.patch("/feedback/:id/review", async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid feedback ID." });
    }

    const updated = await Feedback.findByIdAndUpdate(
      id,
      {
        $set: {
          status: "reviewed",
          reviewedBy: req.user._id,
          reviewedAt: new Date(),
        },
      },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ message: "Feedback entry not found." });
    }

    await logAdminAction(req, {
      action: "FEEDBACK_REVIEWED",
      targetType: "feedback",
      targetId: id,
      summary: `Marked feedback (${updated.rating}/5) as reviewed`,
    });

    return res.json({
      message: "Feedback marked as reviewed.",
      feedback: { ...updated, id: updated._id },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to update feedback.",
    });
  }
});

// ============================================================
// 7. AUDIT LOGS
// ============================================================
router.get("/audit-logs", async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 20);
    const [total, logs] = await Promise.all([
      AdminAuditLog.countDocuments(),
      AdminAuditLog.find()
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    return res.json({
      logs: logs.map((l) => ({ ...l, id: l._id })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch audit logs.",
    });
  }
});

// ============================================================
// 8. USER ACTIVITY & GROWTH ANALYTICS (REAL MONGODB AGGREGATIONS)
// ============================================================
function getRangeConfig(rangeKey) {
  const now = new Date();
  const key = ["7d", "30d", "90d", "12m"].includes(rangeKey) ? rangeKey : "30d";
  let days = 30;
  let monthly = false;
  if (key === "7d") days = 7;
  else if (key === "90d") days = 90;
  else if (key === "12m") {
    days = 365;
    monthly = true;
  }
  const startDate = new Date(now);
  if (monthly) {
    startDate.setMonth(startDate.getMonth() - 11, 1);
    startDate.setHours(0, 0, 0, 0);
  } else {
    startDate.setDate(startDate.getDate() - (days - 1));
    startDate.setHours(0, 0, 0, 0);
  }
  return { key, startDate, now, monthly, days };
}

function buildBuckets(rangeCfg) {
  const buckets = [];
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (rangeCfg.monthly) {
    const cursor = new Date(rangeCfg.startDate);
    for (let i = 0; i < 12; i += 1) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
      const label = `${monthNames[cursor.getMonth()]} ${String(cursor.getFullYear()).slice(2)}`;
      buckets.push({ key, label });
      cursor.setMonth(cursor.getMonth() + 1, 1);
    }
  } else {
    const cursor = new Date(rangeCfg.startDate);
    for (let i = 0; i < rangeCfg.days; i += 1) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}-${String(
        cursor.getDate()
      ).padStart(2, "0")}`;
      const label = `${monthNames[cursor.getMonth()]} ${cursor.getDate()}`;
      buckets.push({ key, label });
      cursor.setDate(cursor.getDate() + 1);
    }
  }
  return buckets;
}

router.get("/analytics/growth", async (req, res) => {
  try {
    const rangeCfg = getRangeConfig(String(req.query?.range || "30d").toLowerCase());
    const now = rangeCfg.now;
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const weekStart = new Date(now.getTime() - 7 * 86400 * 1000);
    const monthStart = new Date(now.getTime() - 30 * 86400 * 1000);
    const yearStart = new Date(now);
    yearStart.setMonth(yearStart.getMonth() - 11, 1);
    yearStart.setHours(0, 0, 0, 0);

    const dateFmt = rangeCfg.monthly ? "%Y-%m" : "%Y-%m-%d";

    const [
      totalUsers,
      newUsersToday,
      newUsersThisWeek,
      newUsersThisMonth,
      usersBeforeRange,
      regBucketsRaw,
      totalInterviews,
      interviewScoreAgg,
      mcqPartCount,
      codingPartCount,
      writtenPartCount,
      topCategoriesRaw,
      interviewBucketsRaw,
      totalPracticeSessions,
      completedPracticeCount,
      practiceScoreAgg,
      popularSubjectsRaw,
      popularLanguagesRaw,
      difficultyDistRaw,
      practiceBucketsRaw,
      monthlyPerfRaw,
      interviewUserIds,
      practiceUserIds,
      roadmapUserIds,
      dauInterviewIds,
      dauPracticeIds,
      wauInterviewIds,
      wauPracticeIds,
      mauInterviewIds,
      mauPracticeIds,
      regularPracticeRaw,
      recentRegisteredRaw,
      recentInterviewUsersRaw,
      recentPracticeUsersRaw,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ createdAt: { $gte: todayStart } }),
      User.countDocuments({ createdAt: { $gte: weekStart } }),
      User.countDocuments({ createdAt: { $gte: monthStart } }),
      User.countDocuments({ createdAt: { $lt: rangeCfg.startDate } }),
      User.aggregate([
        { $match: { createdAt: { $gte: rangeCfg.startDate } } },
        {
          $group: {
            _id: { $dateToString: { format: dateFmt, date: "$createdAt" } },
            count: { $sum: 1 },
          },
        },
      ]),
      Interview.countDocuments(),
      Interview.aggregate([
        { $group: { _id: null, avgScore: { $avg: "$score" } } },
      ]),
      Interview.countDocuments({
        $or: [
          { "stageReport.mcq.totalQuestions": { $gt: 0 } },
          { interviewMode: "assessment" },
        ],
      }),
      Interview.countDocuments({
        $or: [
          { interviewMode: "coding" },
          { "stageReport.coding.totalQuestions": { $gt: 0 } },
        ],
      }),
      Interview.countDocuments({
        $or: [
          { interviewMode: { $in: ["text", "voice"] } },
          { "stageReport.voiceWritten.totalQuestions": { $gt: 0 } },
        ],
      }),
      Interview.aggregate([
        {
          $group: {
            _id: { $ifNull: ["$role", "General"] },
            count: { $sum: 1 },
            avgScore: { $avg: "$score" },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
      Interview.aggregate([
        { $match: { date: { $gte: rangeCfg.startDate } } },
        {
          $group: {
            _id: { $dateToString: { format: dateFmt, date: "$date" } },
            count: { $sum: 1 },
            users: { $addToSet: "$user" },
          },
        },
      ]),
      PracticeSession.countDocuments(),
      PracticeSession.countDocuments({ status: "completed" }),
      PracticeSession.aggregate([
        { $match: { status: "completed" } },
        { $group: { _id: null, avgScore: { $avg: "$score" } } },
      ]),
      PracticeSession.aggregate([
        {
          $group: {
            _id: { $ifNull: ["$topic", "General"] },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 8 },
      ]),
      PracticeSession.aggregate([
        { $match: { practiceType: "coding" } },
        {
          $group: {
            _id: { $ifNull: ["$language", "javascript"] },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 6 },
      ]),
      PracticeSession.aggregate([
        {
          $group: {
            _id: { $ifNull: ["$difficulty", "Medium"] },
            count: { $sum: 1 },
          },
        },
        { $sort: { count: -1 } },
      ]),
      PracticeSession.aggregate([
        { $match: { createdAt: { $gte: rangeCfg.startDate } } },
        {
          $group: {
            _id: { $dateToString: { format: dateFmt, date: "$createdAt" } },
            count: { $sum: 1 },
            users: { $addToSet: "$user" },
          },
        },
      ]),
      Interview.aggregate([
        { $match: { date: { $gte: yearStart } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m", date: "$date" } },
            avgScore: { $avg: "$score" },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Interview.distinct("user"),
      PracticeSession.distinct("user"),
      LearningRoadmap.distinct("user"),
      Interview.distinct("user", { date: { $gte: todayStart } }),
      PracticeSession.distinct("user", { createdAt: { $gte: todayStart } }),
      Interview.distinct("user", { date: { $gte: weekStart } }),
      PracticeSession.distinct("user", { createdAt: { $gte: weekStart } }),
      Interview.distinct("user", { date: { $gte: monthStart } }),
      PracticeSession.distinct("user", { createdAt: { $gte: monthStart } }),
      PracticeSession.aggregate([
        { $match: { status: "completed" } },
        { $group: { _id: "$user", sessions: { $sum: 1 } } },
        { $match: { sessions: { $gte: 2 } } },
        { $count: "total" },
      ]),
      User.find()
        .sort({ createdAt: -1 })
        .limit(6)
        .select("name role isActive createdAt")
        .lean(),
      Interview.aggregate([
        { $sort: { date: -1 } },
        {
          $group: {
            _id: "$user",
            lastActive: { $max: "$date" },
            interviews: { $sum: 1 },
          },
        },
        { $sort: { lastActive: -1 } },
        { $limit: 10 },
      ]),
      PracticeSession.aggregate([
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: "$user",
            lastActive: { $max: "$createdAt" },
            practiceCount: { $sum: 1 },
          },
        },
        { $sort: { lastActive: -1 } },
        { $limit: 10 },
      ]),
    ]);

    const allActiveSet = new Set([
      ...interviewUserIds.map(String),
      ...practiceUserIds.map(String),
      ...roadmapUserIds.map(String),
    ]);
    const dauSet = new Set([...dauInterviewIds.map(String), ...dauPracticeIds.map(String)]);
    const wauSet = new Set([...wauInterviewIds.map(String), ...wauPracticeIds.map(String)]);
    const mauSet = new Set([...mauInterviewIds.map(String), ...mauPracticeIds.map(String)]);

    const buckets = buildBuckets(rangeCfg);
    const regMap = new Map(regBucketsRaw.map((b) => [b._id, b.count]));
    const ivMap = new Map(interviewBucketsRaw.map((b) => [b._id, b]));
    const prMap = new Map(practiceBucketsRaw.map((b) => [b._id, b]));

    let runningTotal = usersBeforeRange;
    const registrations = buckets.map((b) => {
      const count = regMap.get(b.key) || 0;
      runningTotal += count;
      return { key: b.key, label: b.label, count, cumulative: runningTotal };
    });

    const dailyActivity = buckets.map((b) => {
      const iv = ivMap.get(b.key);
      const pr = prMap.get(b.key);
      const activeIds = new Set([
        ...((iv?.users || []).map(String)),
        ...((pr?.users || []).map(String)),
      ]);
      return {
        key: b.key,
        label: b.label,
        activeUsers: activeIds.size,
        interviews: iv?.count || 0,
        practiceSessions: pr?.count || 0,
      };
    });

    // Monthly performance trend (12 months)
    const monthBuckets = buildBuckets({
      monthly: true,
      startDate: yearStart,
      days: 365,
    });
    const perfMap = new Map(monthlyPerfRaw.map((m) => [m._id, m]));
    const monthlyPerformance = monthBuckets.map((b) => ({
      label: b.label,
      avgScore: Math.round(perfMap.get(b.key)?.avgScore || 0),
      interviews: perfMap.get(b.key)?.count || 0,
    }));

    // Merge recently active users (without exposing emails/passwords)
    const activeSummaryMap = new Map();
    for (const row of recentInterviewUsersRaw) {
      const id = String(row._id);
      activeSummaryMap.set(id, {
        userId: id,
        lastActive: row.lastActive,
        interviews: row.interviews,
        practiceCount: 0,
      });
    }
    for (const row of recentPracticeUsersRaw) {
      const id = String(row._id);
      const existing = activeSummaryMap.get(id) || {
        userId: id,
        lastActive: row.lastActive,
        interviews: 0,
        practiceCount: 0,
      };
      if (new Date(row.lastActive) > new Date(existing.lastActive)) {
        existing.lastActive = row.lastActive;
      }
      existing.practiceCount = row.practiceCount;
      activeSummaryMap.set(id, existing);
    }
    const topActiveIds = Array.from(activeSummaryMap.values())
      .sort((a, b) => new Date(b.lastActive) - new Date(a.lastActive))
      .slice(0, 6);
    const activeUsersMeta = await User.find({
      _id: { $in: topActiveIds.map((u) => u.userId) },
    })
      .select("name")
      .lean();
    const userNameMap = new Map(activeUsersMeta.map((u) => [String(u._id), u.name]));

    const recentActiveUsers = topActiveIds.map((item) => ({
      id: item.userId,
      name: userNameMap.get(item.userId) || "Candidate",
      lastActive: item.lastActive,
      interviews: item.interviews,
      practiceCount: item.practiceCount,
    }));

    return res.json({
      range: rangeCfg.key,
      summary: {
        totalUsers,
        totalActiveUsers: allActiveSet.size,
        newUsersToday,
        newUsersThisWeek,
        newUsersThisMonth,
        totalMockInterviews: totalInterviews,
        totalCompletedInterviews: totalInterviews,
        totalPracticeSessions,
        completedPracticeSessions: completedPracticeCount,
        avgInterviewScore: Math.round(interviewScoreAgg[0]?.avgScore || 0),
        avgPracticeScore: Math.round(practiceScoreAgg[0]?.avgScore || 0),
        dailyActiveUsers: dauSet.size,
        weeklyActiveUsers: wauSet.size,
        monthlyActiveUsers: mauSet.size,
        usersWithCompletedInterviews: interviewUserIds.length,
        regularPracticeUsers: regularPracticeRaw[0]?.total || 0,
      },
      registrations,
      dailyActivity,
      interviewAnalytics: {
        total: totalInterviews,
        completed: totalInterviews,
        avgScore: Math.round(interviewScoreAgg[0]?.avgScore || 0),
        mcqParticipation: mcqPartCount,
        codingParticipation: codingPartCount,
        writtenParticipation: writtenPartCount,
        topCategories: topCategoriesRaw.map((c) => ({
          category: c._id,
          count: c.count,
          avgScore: Math.round(c.avgScore || 0),
        })),
      },
      practiceAnalytics: {
        total: totalPracticeSessions,
        avgScore: Math.round(practiceScoreAgg[0]?.avgScore || 0),
        popularSubjects: popularSubjectsRaw.map((s) => ({
          subject: s._id,
          count: s.count,
        })),
        popularLanguages: popularLanguagesRaw.map((l) => ({
          language: l._id,
          count: l.count,
        })),
        difficultyDistribution: difficultyDistRaw.map((d) => ({
          difficulty: d._id,
          count: d.count,
        })),
      },
      monthlyPerformance,
      recentRegisteredUsers: recentRegisteredRaw.map((u) => ({
        id: u._id,
        name: u.name,
        role: u.role || "user",
        isActive: u.isActive !== false,
        createdAt: u.createdAt,
      })),
      recentActiveUsers,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load user activity & growth analytics.",
    });
  }
});

router.get("/analytics/activity", async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 12);
    const search = String(req.query?.search || "").trim().toLowerCase();
    const typeFilter = String(req.query?.type || "").trim().toLowerCase();
    const fromDate = req.query?.fromDate ? new Date(req.query.fromDate) : null;
    const toDate = req.query?.toDate ? new Date(req.query.toDate) : null;
    if (toDate) toDate.setHours(23, 59, 59, 999);

    const dateQuery = (field) => {
      const q = {};
      if (fromDate || toDate) {
        q[field] = {};
        if (fromDate) q[field].$gte = fromDate;
        if (toDate) q[field].$lte = toDate;
      }
      return q;
    };

    const [users, interviews, practices, roadmaps] = await Promise.all([
      !typeFilter || typeFilter === "registration"
        ? User.find(dateQuery("createdAt"))
            .sort({ createdAt: -1 })
            .limit(120)
            .select("name createdAt isActive")
            .lean()
        : [],
      !typeFilter || typeFilter === "interview"
        ? Interview.find(dateQuery("date"))
            .sort({ date: -1 })
            .limit(120)
            .populate("user", "name")
            .select("role interviewMode score performance date createdAt user")
            .lean()
        : [],
      !typeFilter || typeFilter === "practice"
        ? PracticeSession.find(dateQuery("createdAt"))
            .sort({ createdAt: -1 })
            .limit(120)
            .populate("user", "name")
            .select("topic practiceType status score createdAt user")
            .lean()
        : [],
      !typeFilter || typeFilter === "roadmap"
        ? LearningRoadmap.find(dateQuery("updatedAt"))
            .sort({ updatedAt: -1 })
            .limit(120)
            .populate("user", "name")
            .select("targetRole overallProgressPct updatedAt user")
            .lean()
        : [],
    ]);

    const combined = [
      ...users.map((u) => ({
        id: `reg-${u._id}`,
        userName: u.name || "Candidate",
        activityType: "Registration",
        subject: "Account Created",
        date: u.createdAt,
        status: u.isActive !== false ? "Active" : "Inactive",
      })),
      ...interviews.map((iv) => ({
        id: `iv-${iv._id}`,
        userName: iv.user?.name || "Candidate",
        activityType: "Interview",
        subject: `${iv.role || "Mock Interview"} (${iv.interviewMode || "text"})`,
        date: iv.date || iv.createdAt,
        status: `Completed (${iv.score ?? 0}%)`,
      })),
      ...practices.map((ps) => ({
        id: `pr-${ps._id}`,
        userName: ps.user?.name || "Candidate",
        activityType: "Practice",
        subject: `${ps.topic || "General"} (${ps.practiceType || "mcq"})`,
        date: ps.createdAt,
        status:
          ps.status === "completed"
            ? `Completed (${ps.score ?? 0}%)`
            : "In Progress",
      })),
      ...roadmaps.map((rm) => ({
        id: `rm-${rm._id}`,
        userName: rm.user?.name || "Candidate",
        activityType: "Roadmap",
        subject: rm.targetRole || "Learning Roadmap",
        date: rm.updatedAt,
        status: `${rm.overallProgressPct ?? 0}% Progress`,
      })),
    ]
      .filter((item) => {
        if (!search) return true;
        return (
          item.userName.toLowerCase().includes(search) ||
          item.subject.toLowerCase().includes(search) ||
          item.activityType.toLowerCase().includes(search)
        );
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    const total = combined.length;
    const paginated = combined.slice(skip, skip + limit);

    return res.json({
      activities: paginated,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load recent activity log.",
    });
  }
});

module.exports = router;
