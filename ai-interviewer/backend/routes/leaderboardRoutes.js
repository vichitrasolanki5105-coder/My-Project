const express = require("express");
const router = express.Router();

const Interview = require("../models/Interview");
const User = require("../models/user");
const { protect } = require("../middleware/authMiddleware");

const ALLOWED_CATEGORIES = new Set([
  "global",
  "weekly",
  "monthly",
  "mcq",
  "coding",
]);

const TIE_BREAK_RULE =
  "Ranked by highest average score, then more completed interviews, then higher total score, then highest best score.";

function getInitials(name) {
  const clean = String(name || "Candidate").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "C";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function extractCategoryScore(interview, category) {
  if (category === "mcq") {
    const val = interview?.stageReport?.mcq?.score;
    return Number.isFinite(Number(val)) ? Number(val) : null;
  }

  if (category === "coding") {
    if (interview?.interviewMode === "coding") {
      return Number.isFinite(Number(interview.score))
        ? Number(interview.score)
        : null;
    }
    const codingVal = interview?.stageReport?.coding?.score;
    return Number.isFinite(Number(codingVal)) ? Number(codingVal) : null;
  }

  // global, weekly, monthly
  return Number.isFinite(Number(interview?.score))
    ? Number(interview.score)
    : null;
}

function getDateCutoff(category) {
  const now = Date.now();
  if (category === "weekly") {
    return new Date(now - 7 * 24 * 60 * 60 * 1000);
  }
  if (category === "monthly") {
    return new Date(now - 30 * 24 * 60 * 60 * 1000);
  }
  return null;
}

function computeTrend(scoresChronological) {
  if (scoresChronological.length < 2) {
    return { direction: "flat", delta: 0, label: "Not enough data" };
  }
  const latest = scoresChronological[scoresChronological.length - 1];
  const previous = scoresChronological[scoresChronological.length - 2];
  const delta = Math.round((latest - previous) * 10) / 10;
  if (delta > 0) {
    return { direction: "up", delta, label: `+${delta} vs previous` };
  }
  if (delta < 0) {
    return { direction: "down", delta, label: `${delta} vs previous` };
  }
  return { direction: "flat", delta: 0, label: "No change vs previous" };
}

async function buildLeaderboardData(category, currentUserId) {
  const query = {};
  const cutoff = getDateCutoff(category);
  if (cutoff) {
    query.date = { $gte: cutoff };
  }

  // Fetch only minimal numeric/metadata fields — NEVER fetch answers, resume, or feedback
  const interviews = await Interview.find(query)
    .select("user score interviewMode stageReport.mcq.score stageReport.coding.score date createdAt")
    .sort({ date: 1, createdAt: 1 })
    .lean();

  const buckets = new Map();

  for (const item of interviews) {
    const uid = item?.user ? String(item.user) : "";
    if (!uid) continue;

    const metricScore = extractCategoryScore(item, category);
    if (metricScore === null || metricScore < 0 || metricScore > 100) {
      continue;
    }

    if (!buckets.has(uid)) {
      buckets.set(uid, {
        userId: uid,
        scores: [],
        totalScore: 0,
        bestScore: -Infinity,
      });
    }

    const b = buckets.get(uid);
    b.scores.push(metricScore);
    b.totalScore += metricScore;
    if (metricScore > b.bestScore) {
      b.bestScore = metricScore;
    }
  }

  const userIds = Array.from(buckets.keys());
  const users =
    userIds.length > 0
      ? await User.find({ _id: { $in: userIds } })
          .select("name")
          .lean()
      : [];

  const nameMap = new Map(
    users.map((u) => [String(u._id), String(u.name || "Candidate").trim()])
  );

  // Strictly public-safe entries: NO email, phone, password, resume, or private answers
  const entries = [];
  for (const [uid, b] of buckets.entries()) {
    const displayName = nameMap.get(uid) || "Candidate";
    const completedInterviews = b.scores.length;
    if (completedInterviews === 0) continue;

    const averageScore =
      Math.round((b.totalScore / completedInterviews) * 10) / 10;
    const totalScore = Math.round(b.totalScore * 10) / 10;
    const bestScore = Math.round(b.bestScore * 10) / 10;
    const trend = computeTrend(b.scores);

    entries.push({
      userId: uid,
      displayName,
      initials: getInitials(displayName),
      totalScore,
      completedInterviews,
      averageScore,
      bestScore,
      trend,
      isCurrentUser: uid === String(currentUserId),
    });
  }

  // Clear deterministic tie-breaking order
  entries.sort((a, b) => {
    if (b.averageScore !== a.averageScore) {
      return b.averageScore - a.averageScore;
    }
    if (b.completedInterviews !== a.completedInterviews) {
      return b.completedInterviews - a.completedInterviews;
    }
    if (b.totalScore !== a.totalScore) {
      return b.totalScore - a.totalScore;
    }
    if (b.bestScore !== a.bestScore) {
      return b.bestScore - a.bestScore;
    }
    return a.displayName.localeCompare(b.displayName);
  });

  const ranked = entries.map((entry, idx) => ({
    rank: idx + 1,
    displayName: entry.displayName,
    initials: entry.initials,
    totalScore: entry.totalScore,
    completedInterviews: entry.completedInterviews,
    averageScore: entry.averageScore,
    bestScore: entry.bestScore,
    trend: entry.trend,
    isCurrentUser: entry.isCurrentUser,
  }));

  const myRanking = ranked.find((r) => r.isCurrentUser) || null;

  return {
    category,
    tieBreakRule: TIE_BREAK_RULE,
    totalParticipants: ranked.length,
    topThree: ranked.slice(0, 3),
    rankings: ranked,
    myRanking,
  };
}

// GET /api/leaderboard?category=global|weekly|monthly|mcq|coding
router.get("/", protect, async (req, res) => {
  try {
    const rawCat = String(req.query?.category || "global")
      .trim()
      .toLowerCase();
    const category = ALLOWED_CATEGORIES.has(rawCat) ? rawCat : "global";

    const data = await buildLeaderboardData(category, req.user._id);
    return res.json(data);
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load leaderboard.",
    });
  }
});

// GET /api/leaderboard/me - Authenticated user's rank across categories
router.get("/me", protect, async (req, res) => {
  try {
    const categories = ["global", "weekly", "monthly", "mcq", "coding"];
    const results = {};
    for (const cat of categories) {
      const data = await buildLeaderboardData(cat, req.user._id);
      results[cat] = {
        myRanking: data.myRanking,
        totalParticipants: data.totalParticipants,
      };
    }
    return res.json({
      tieBreakRule: TIE_BREAK_RULE,
      categories: results,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load your ranking summary.",
    });
  }
});

module.exports = router;
