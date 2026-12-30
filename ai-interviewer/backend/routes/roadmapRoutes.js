const express = require("express");
const router = express.Router();

const LearningRoadmap = require("../models/LearningRoadmap");
const Interview = require("../models/Interview");
const {
  PracticeProgress,
  PracticeSession,
} = require("../models/PracticeModels");
const { protect } = require("../middleware/authMiddleware");
const {
  hasValidGeminiKey,
  generateLearningRoadmapPlan,
  generateTopicLessonContent,
} = require("../services/aiService");
const { buildGeneralReferenceLesson } = require("../data/lessonFallbackContent");
const {
  getAppBaseUrl,
  dispatchEmailInBackground,
} = require("../services/emailService");
const {
  buildLearningRoadmapEmail,
} = require("../services/emailTemplates");

function toTopicId(name, idx) {
  const slug = String(name || `topic-${idx}`)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || `topic-${idx}`;
}

function average(nums) {
  const valid = nums.filter((n) => Number.isFinite(n));
  if (valid.length === 0) return null;
  return Math.round(valid.reduce((s, n) => s + n, 0) / valid.length);
}

function recomputeRoadmapCounts(roadmap) {
  const topics = Array.isArray(roadmap.topics) ? roadmap.topics : [];
  const total = topics.length;
  const completedCount = topics.filter((t) => t.status === "completed").length;
  const pendingCount = Math.max(0, total - completedCount);
  const progressSum = topics.reduce(
    (sum, t) =>
      sum + (t.status === "completed" ? 100 : Number(t.progressPct) || 0),
    0
  );
  roadmap.completedCount = completedCount;
  roadmap.pendingCount = pendingCount;
  roadmap.overallProgressPct = total > 0 ? Math.round(progressSum / total) : 0;
}

async function analyzeUserPerformance(userId) {
  const [interviews, practiceProgress, recentPractice] = await Promise.all([
    Interview.find({ user: userId })
      .sort({ date: -1, createdAt: -1 })
      .limit(30)
      .select("role score interviewMode stageReport responses aiFeedback date")
      .lean(),
    PracticeProgress.findOne({ user: userId }).lean(),
    PracticeSession.find({ user: userId, status: "completed" })
      .sort({ completedAt: -1, createdAt: -1 })
      .limit(30)
      .select("topic score accuracyPct practiceType incorrectCount aiFeedback")
      .lean(),
  ]);

  const mcqScores = [];
  const codingScores = [];
  const vwScores = [];
  const topicBucket = new Map();
  const mistakes = new Set();

  const addTopicScore = (topicName, scoreVal) => {
    const clean = String(topicName || "").trim();
    if (!clean || !Number.isFinite(Number(scoreVal))) return;
    const entry = topicBucket.get(clean) || { name: clean, scores: [] };
    entry.scores.push(Number(scoreVal));
    topicBucket.set(clean, entry);
  };

  for (const iv of interviews) {
    if (iv?.stageReport?.mcq && Number.isFinite(Number(iv.stageReport.mcq.score))) {
      mcqScores.push(Number(iv.stageReport.mcq.score));
    }
    if (iv?.interviewMode === "coding" && Number.isFinite(Number(iv.score))) {
      codingScores.push(Number(iv.score));
    } else if (
      iv?.stageReport?.coding &&
      Number.isFinite(Number(iv.stageReport.coding.score))
    ) {
      codingScores.push(Number(iv.stageReport.coding.score));
    }
    if (
      iv?.stageReport?.voiceWritten &&
      Number.isFinite(Number(iv.stageReport.voiceWritten.score))
    ) {
      vwScores.push(Number(iv.stageReport.voiceWritten.score));
    }

    for (const resp of iv?.responses || []) {
      if (resp?.topic && Number.isFinite(Number(resp.score))) {
        addTopicScore(resp.topic, Number(resp.score));
        if (Number(resp.score) < 55) {
          mistakes.add(resp.topic);
        }
      }
    }
    for (const w of iv?.aiFeedback?.weaknesses || []) {
      if (w) mistakes.add(String(w).slice(0, 90));
    }
  }

  for (const ps of recentPractice) {
    if (ps.practiceType === "coding") {
      if (Number.isFinite(Number(ps.score))) codingScores.push(Number(ps.score));
    } else if (Number.isFinite(Number(ps.accuracyPct))) {
      mcqScores.push(Number(ps.accuracyPct));
    }
    addTopicScore(ps.topic, Number(ps.score));
    if (Number(ps.incorrectCount) > 0 && ps.topic) {
      mistakes.add(ps.topic);
    }
  }

  for (const ts of practiceProgress?.topicStats || []) {
    const total = (ts.mcqAttempted || 0) + (ts.codingAttempted || 0);
    const good = (ts.mcqCorrect || 0) + (ts.codingSolved || 0);
    if (total > 0) {
      addTopicScore(ts.topic, Math.round((good / total) * 100));
    }
  }

  const rankedTopics = Array.from(topicBucket.values())
    .map((entry) => ({
      name: entry.name,
      avg: average(entry.scores),
    }))
    .filter((t) => t.avg !== null)
    .sort((a, b) => a.avg - b.avg);

  const weakTopics = rankedTopics
    .filter((t) => t.avg < 55)
    .map((t) => t.name)
    .slice(0, 5);
  const needsImprovement = rankedTopics
    .filter((t) => t.avg >= 55 && t.avg < 75)
    .map((t) => t.name)
    .slice(0, 5);
  const strongTopics = rankedTopics
    .filter((t) => t.avg >= 75)
    .map((t) => t.name)
    .slice(-5)
    .reverse();

  const targetRole = interviews[0]?.role || "Full Stack Developer";
  const hasHistory = interviews.length > 0 || recentPractice.length > 0;

  return {
    targetRole,
    analysis: {
      hasHistory,
      totalInterviewsAnalyzed: interviews.length,
      totalPracticeSessionsAnalyzed: recentPractice.length,
      mcqAveragePct: average(mcqScores),
      codingAveragePct: average(codingScores),
      voiceWrittenAveragePct: average(vwScores),
      strongTopics,
      weakTopics,
      needsImprovement,
      frequentMistakes: Array.from(mistakes).slice(0, 6),
      summary: hasHistory
        ? `Analyzed ${interviews.length} interview(s) and ${recentPractice.length} practice session(s).`
        : "No completed interviews or practice sessions yet. Start with the foundational sequence below.",
      nextTopic:
        weakTopics[0] ||
        needsImprovement[0] ||
        (hasHistory ? "Data Structures and Algorithms" : "Programming Fundamentals"),
      reviseTopic:
        weakTopics[1] ||
        weakTopics[0] ||
        needsImprovement[0] ||
        "Core CS Fundamentals",
      codingFocus:
        average(codingScores) !== null && average(codingScores) < 70
          ? "Arrays, Hashing & Edge-Case Handling"
          : "Dynamic Programming & System Problem Solving",
      attentionArea:
        weakTopics.length > 0
          ? `${weakTopics[0]} (lowest observed accuracy)`
          : hasHistory
          ? "Timed coding efficiency & structured answers"
          : "Complete your first Mock Interview to unlock tailored analysis",
    },
    rankedTopicMap: new Map(rankedTopics.map((t) => [t.name.toLowerCase(), t.avg])),
  };
}

function buildFallbackRoadmapTopics(analysis) {
  const priorityNames = Array.from(
    new Set([
      ...(analysis.weakTopics || []),
      ...(analysis.needsImprovement || []),
      "Data Structures and Algorithms",
      "JavaScript",
      "DBMS",
      "OOP Concepts",
      "Operating Systems",
      "Computer Networks",
      "System Design Basics",
    ])
  ).slice(0, 7);

  return priorityNames.map((name, idx) => {
    const level =
      idx < 2 ? "Beginner" : idx < 5 ? "Intermediate" : "Advanced";
    const nextName = priorityNames[idx + 1] || "Full Mock Assessment";
    return {
      name,
      level,
      dailyTarget:
        level === "Beginner"
          ? "30 min core concepts + 10 Practice MCQs"
          : level === "Intermediate"
          ? "40 min revision + 1 Coding Problem"
          : "45 min deep dive + 1 Timed Mock Session",
      practiceRecommendations: [
        `Complete 10 ${level} MCQs on ${name} in Practice Mode`,
        `Review explanations for every missed concept in ${name}`,
      ],
      codingRecommendations: [
        `Solve 1–2 problems related to ${name} in your preferred language`,
      ],
      revisionSuggestions: [
        `Summarize key trade-offs and edge cases in ${name}`,
      ],
      recommendedNext: nextName,
    };
  });
}

// GET /api/roadmap - Fetch authenticated user's private roadmap + live analysis
router.get("/", protect, async (req, res) => {
  try {
    const [roadmap, live] = await Promise.all([
      LearningRoadmap.findOne({ user: req.user._id }),
      analyzeUserPerformance(req.user._id),
    ]);

    if (!roadmap) {
      return res.json({
        exists: false,
        analysis: live.analysis,
        roadmap: null,
      });
    }

    return res.json({
      exists: true,
      analysis: live.analysis,
      roadmap,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load learning roadmap.",
    });
  }
});

// POST /api/roadmap/generate - Build or refresh personalized roadmap from real MongoDB data
router.post("/generate", protect, async (req, res) => {
  try {
    const live = await analyzeUserPerformance(req.user._id);
    const targetRole = String(req.body?.targetRole || live.targetRole || "Full Stack Developer").trim();

    let existing = await LearningRoadmap.findOne({ user: req.user._id });
    const previousStatusMap = new Map(
      (existing?.topics || []).map((t) => [
        t.name.toLowerCase(),
        {
          status: t.status,
          progressPct: t.progressPct,
          completedAt: t.completedAt,
          lessonContent: t.lessonContent || null,
        },
      ])
    );

    let generatedWithAI = false;
    let planTopics = [];
    let dailyPlan = [];
    let summary = live.analysis.summary;
    let nextTopic = live.analysis.nextTopic;
    let reviseTopic = live.analysis.reviseTopic;
    let codingFocus = live.analysis.codingFocus;
    let attentionArea = live.analysis.attentionArea;

    if (hasValidGeminiKey()) {
      try {
        const aiPlan = await generateLearningRoadmapPlan({
          targetRole,
          analysis: live.analysis,
        });
        planTopics = aiPlan.topics.slice(0, 9);
        dailyPlan = Array.isArray(aiPlan.dailyPlan) ? aiPlan.dailyPlan.slice(0, 7) : [];
        summary = aiPlan.summary || summary;
        nextTopic = aiPlan.nextTopic || nextTopic;
        reviseTopic = aiPlan.reviseTopic || reviseTopic;
        codingFocus = aiPlan.codingFocus || codingFocus;
        attentionArea = aiPlan.attentionArea || attentionArea;
        generatedWithAI = true;
      } catch (aiErr) {
        console.warn("[Roadmap] Falling back to data-driven plan:", aiErr?.message || aiErr);
      }
    }

    if (planTopics.length === 0) {
      planTopics = buildFallbackRoadmapTopics(live.analysis);
      dailyPlan = planTopics.slice(0, 5).map((t, idx) => ({
        day: `Day ${idx + 1}`,
        goal: `${t.name}: ${t.dailyTarget}`,
        minutes: 40,
      }));
    }

    const seenTopicIds = new Set();
    const uniquePlanTopics = [];
    for (const t of planTopics) {
      const name = String(t?.name || "").trim();
      if (!name) continue;
      const slug = toTopicId(name, uniquePlanTopics.length + 1);
      if (seenTopicIds.has(slug)) continue;
      seenTopicIds.add(slug);
      uniquePlanTopics.push({ ...t, name });
    }

    const mappedTopics = uniquePlanTopics.map((t, idx) => {
      const name = String(t.name || `Topic ${idx + 1}`).trim();
      const prev = previousStatusMap.get(name.toLowerCase());
      const level = ["Beginner", "Intermediate", "Advanced"].includes(t.level)
        ? t.level
        : idx < 2
        ? "Beginner"
        : idx < 5
        ? "Intermediate"
        : "Advanced";

      return {
        topicId: toTopicId(name, idx + 1),
        name,
        level,
        order: idx + 1,
        status: prev?.status || "pending",
        progressPct: prev?.status === "completed" ? 100 : prev?.progressPct || 0,
        recommendedNext:
          t.recommendedNext ||
          uniquePlanTopics[idx + 1]?.name ||
          "Take Full Mock Interview",
        dailyTarget: String(t.dailyTarget || "30 min practice"),
        practiceRecommendations: Array.isArray(t.practiceRecommendations)
          ? t.practiceRecommendations.map(String)
          : [],
        codingRecommendations: Array.isArray(t.codingRecommendations)
          ? t.codingRecommendations.map(String)
          : [],
        revisionSuggestions: Array.isArray(t.revisionSuggestions)
          ? t.revisionSuggestions.map(String)
          : [],
        sourceAccuracyPct: live.rankedTopicMap.get(name.toLowerCase()) ?? null,
        completedAt: prev?.completedAt || null,
        lessonContent: prev?.lessonContent || null,
      };
    });

    if (!existing) {
      existing = new LearningRoadmap({ user: req.user._id });
    }

    existing.targetRole = targetRole;
    existing.generatedWithAI = generatedWithAI;
    existing.analysis = {
      ...live.analysis,
      summary,
      nextTopic,
      reviseTopic,
      codingFocus,
      attentionArea,
    };
    existing.dailyPlan = dailyPlan;
    existing.topics = mappedTopics;
    existing.lastGeneratedAt = new Date();
    recomputeRoadmapCounts(existing);
    await existing.save();

    dispatchEmailInBackground({
      user: req.user,
      emailType: "learning_roadmap",
      eventKey: `learning_roadmap:${existing._id}:${existing.lastGeneratedAt.getTime()}`,
      preferenceKey: "learningRoadmapEmails",
      to: req.user.email,
      template: buildLearningRoadmapEmail({
        name: req.user.name,
        targetRole: existing.targetRole,
        totalTopics: existing.topics?.length || 0,
        nextTopic: existing.analysis?.nextTopic || existing.topics?.[0]?.name || "",
        roadmapUrl: `${getAppBaseUrl(req)}/roadmap`,
      }),
    });

    return res.status(201).json({
      exists: true,
      roadmap: existing,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to generate learning roadmap.",
    });
  }
});

// GET /api/roadmap/continue - Find the last unfinished lesson to resume smoothly
router.get("/continue", protect, async (req, res) => {
  try {
    const roadmap = await LearningRoadmap.findOne({ user: req.user._id });
    if (!roadmap || !Array.isArray(roadmap.topics) || roadmap.topics.length === 0) {
      return res.json({
        exists: false,
        topic: null,
        roadmap: roadmap || null,
      });
    }

    const topics = roadmap.topics;
    let target = null;

    if (roadmap.lastOpenedTopicId) {
      const last = topics.find((t) => t.topicId === roadmap.lastOpenedTopicId);
      if (last && last.status !== "completed") {
        target = last;
      }
    }
    if (!target) {
      target = topics.find((t) => t.status === "in_progress");
    }
    if (!target) {
      target = topics.find((t) => t.status !== "completed");
    }
    if (!target) {
      target = topics[0];
    }

    roadmap.lastOpenedTopicId = target.topicId;
    await roadmap.save();

    return res.json({
      exists: true,
      topic: target,
      roadmap,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to resume learning roadmap.",
    });
  }
});

// GET /api/roadmap/topics/:topicId/lesson - Fetch cached lesson or generate via Gemini AI
router.get("/topics/:topicId/lesson", protect, async (req, res) => {
  try {
    const roadmap = await LearningRoadmap.findOne({ user: req.user._id });
    if (!roadmap) {
      return res.status(404).json({ message: "Learning roadmap not found." });
    }

    const topic = (roadmap.topics || []).find(
      (t) => t.topicId === String(req.params.topicId)
    );
    if (!topic) {
      return res.status(404).json({ message: "Roadmap topic not found." });
    }

    const forceRefresh = req.query?.refresh === "true";
    const hasCachedLesson =
      topic.lessonContent &&
      typeof topic.lessonContent.introduction === "string" &&
      topic.lessonContent.introduction.trim().length > 0 &&
      Array.isArray(topic.lessonContent.sections) &&
      topic.lessonContent.sections.length > 0;

    let aiNotice = "";
    if (!hasCachedLesson || forceRefresh) {
      let lesson = null;

      if (hasValidGeminiKey()) {
        try {
          lesson = await generateTopicLessonContent({
            topicName: topic.name,
            level: topic.level,
            targetRole: roadmap.targetRole || "Full Stack Developer",
          });
        } catch (aiErr) {
          console.warn(
            `[Roadmap Lesson] Gemini failed for "${topic.name}", using reference lesson:`,
            aiErr?.message || aiErr
          );
          aiNotice =
            "Gemini AI is temporarily unavailable — showing a verified reference lesson. You can click Regenerate with AI anytime.";
        }
      } else {
        aiNotice =
          "Gemini API key is not configured — showing a verified reference lesson.";
      }

      if (!lesson) {
        lesson = buildGeneralReferenceLesson({
          topicName: topic.name,
          level: topic.level,
          targetRole: roadmap.targetRole || "Full Stack Developer",
        });
      }

      topic.lessonContent = lesson;
    }

    // Track user progress & last opened lesson persistently
    if (topic.status === "pending") {
      topic.status = "in_progress";
      topic.progressPct = Math.max(Number(topic.progressPct) || 0, 20);
    }
    roadmap.lastOpenedTopicId = topic.topicId;
    roadmap.markModified("topics");
    recomputeRoadmapCounts(roadmap);
    await roadmap.save();

    return res.json({
      topic,
      lesson: topic.lessonContent,
      generatedWithAI: Boolean(topic.lessonContent?.generatedWithAI),
      aiNotice,
      roadmap,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load topic lesson.",
    });
  }
});

// PATCH /api/roadmap/topics/:topicId - Update topic status & progress persistently
router.patch("/topics/:topicId", protect, async (req, res) => {
  try {
    const roadmap = await LearningRoadmap.findOne({ user: req.user._id });
    if (!roadmap) {
      return res.status(404).json({ message: "Learning roadmap not found." });
    }

    const topic = (roadmap.topics || []).find(
      (t) => t.topicId === String(req.params.topicId)
    );
    if (!topic) {
      return res.status(404).json({ message: "Roadmap topic not found." });
    }

    const allowedStatuses = new Set(["pending", "in_progress", "completed"]);
    const nextStatus = req.body?.status;
    if (nextStatus && !allowedStatuses.has(nextStatus)) {
      return res.status(400).json({ message: "Invalid topic status." });
    }

    if (nextStatus) {
      topic.status = nextStatus;
      if (nextStatus === "completed") {
        topic.progressPct = 100;
        topic.completedAt = new Date();
      } else if (nextStatus === "in_progress") {
        topic.progressPct = Math.max(
          Number(req.body?.progressPct) || topic.progressPct || 35,
          10
        );
        topic.completedAt = null;
      } else {
        topic.progressPct = 0;
        topic.completedAt = null;
      }
    } else if (Number.isFinite(Number(req.body?.progressPct))) {
      topic.progressPct = Math.max(
        0,
        Math.min(100, Math.round(Number(req.body.progressPct)))
      );
      if (topic.progressPct === 100) {
        topic.status = "completed";
        topic.completedAt = new Date();
      }
    }

    roadmap.lastOpenedTopicId = topic.topicId;
    roadmap.markModified("topics");
    recomputeRoadmapCounts(roadmap);
    await roadmap.save();

    return res.json({ roadmap });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to update topic progress.",
    });
  }
});

module.exports = router;
