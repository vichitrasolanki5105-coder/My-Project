const crypto = require("crypto");
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const ManagedQuestion = require("../models/ManagedQuestion");
const {
  PracticeSession,
  PracticeSubmission,
  PracticeProgress,
} = require("../models/PracticeModels");
const {
  CODING_QUESTIONS,
  normalizeLanguage,
  sanitizeCodingQuestionForClient,
  splitSampleAndHiddenTestCases,
} = require("../data/codingQuestions");
const {
  PRACTICE_TOPICS,
  getTopicByNameOrId,
  getFallbackPracticeMcqs,
  getAvailablePracticeCounts,
} = require("../data/practiceTopics");
const {
  hasValidGeminiKey,
  generatePersonalizedMcqQuestions,
  generateInterviewFeedback,
} = require("../services/aiService");
const {
  CodeExecutionError,
  evaluateCodingSubmission,
} = require("../services/codeExecutorService");

// Lightweight per-user in-memory rate limiter for AI generation endpoints
const aiGenBuckets = new Map();
function allowAiGeneration(userId) {
  const key = String(userId);
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxPerMin = 12;
  const recent = (aiGenBuckets.get(key) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxPerMin) return false;
  recent.push(now);
  aiGenBuckets.set(key, recent);
  return true;
}

function getTodayUtc() {
  return new Date().toISOString().slice(0, 10);
}

function getYesterdayUtc() {
  return new Date(Date.now() - 86400 * 1000).toISOString().slice(0, 10);
}

async function updateUserPracticeProgress({
  userId,
  practiceType,
  topic,
  mcqAttempted = 0,
  mcqCorrect = 0,
  codingAttempted = 0,
  codingSolved = 0,
  score = 0,
  pointsEarned = 0,
}) {
  let progress = await PracticeProgress.findOne({ user: userId });
  if (!progress) {
    progress = new PracticeProgress({ user: userId });
  }

  const today = getTodayUtc();
  const yesterday = getYesterdayUtc();

  if (progress.lastActivityDate !== today) {
    if (progress.lastActivityDate === yesterday) {
      progress.currentStreak = (progress.currentStreak || 0) + 1;
    } else {
      progress.currentStreak = 1;
    }
    progress.longestStreak = Math.max(
      progress.longestStreak || 0,
      progress.currentStreak
    );
    progress.lastActivityDate = today;
    if (!Array.isArray(progress.activityDates)) progress.activityDates = [];
    if (!progress.activityDates.includes(today)) {
      progress.activityDates.push(today);
      if (progress.activityDates.length > 90) {
        progress.activityDates = progress.activityDates.slice(-90);
      }
    }
  }

  progress.completedSessions = (progress.completedSessions || 0) + 1;
  if (practiceType === "coding") {
    progress.codingSessionsCompleted =
      (progress.codingSessionsCompleted || 0) + 1;
    progress.totalCodingAttempted =
      (progress.totalCodingAttempted || 0) + codingAttempted;
    progress.totalCodingSolved =
      (progress.totalCodingSolved || 0) + codingSolved;
    progress.codingScoreSum = (progress.codingScoreSum || 0) + Number(score || 0);
  } else {
    progress.mcqSessionsCompleted = (progress.mcqSessionsCompleted || 0) + 1;
    progress.totalMcqAttempted = (progress.totalMcqAttempted || 0) + mcqAttempted;
    progress.totalMcqCorrect = (progress.totalMcqCorrect || 0) + mcqCorrect;
    progress.mcqScoreSum = (progress.mcqScoreSum || 0) + Number(score || 0);
  }
  progress.totalPoints = (progress.totalPoints || 0) + Number(pointsEarned || 0);

  if (!Array.isArray(progress.topicStats)) progress.topicStats = [];
  let stat = progress.topicStats.find(
    (s) => s.topic.toLowerCase() === String(topic || "").toLowerCase()
  );
  if (!stat) {
    progress.topicStats.push({
      topic,
      mcqAttempted: 0,
      mcqCorrect: 0,
      codingAttempted: 0,
      codingSolved: 0,
      totalPoints: 0,
      lastPracticedAt: new Date(),
    });
    stat = progress.topicStats[progress.topicStats.length - 1];
  }
  stat.mcqAttempted += mcqAttempted;
  stat.mcqCorrect += mcqCorrect;
  stat.codingAttempted += codingAttempted;
  stat.codingSolved += codingSolved;
  stat.totalPoints += Number(pointsEarned || 0);
  stat.lastPracticedAt = new Date();

  progress.markModified("topicStats");
  progress.markModified("activityDates");
  await progress.save();
  return progress;
}

function sanitizeSessionForClient(session) {
  const isDone = session.status === "completed";
  return {
    sessionId: session.sessionId,
    practiceType: session.practiceType,
    topic: session.topic,
    difficulty: session.difficulty,
    timerSecondsPerQuestion: session.timerSecondsPerQuestion || 0,
    language: session.language || "javascript",
    totalQuestions: session.totalQuestions || 0,
    attemptedQuestions: session.attemptedQuestions || 0,
    correctCount: isDone ? session.correctCount || 0 : null,
    incorrectCount: isDone ? session.incorrectCount || 0 : null,
    unansweredCount: isDone ? session.unansweredCount || 0 : null,
    accuracyPct: isDone ? session.accuracyPct || 0 : null,
    score: isDone ? session.score || 0 : null,
    pointsEarned: isDone ? session.pointsEarned || 0 : 0,
    timeTakenSeconds: session.timeTakenSeconds || 0,
    status: session.status,
    generatedWithAI: Boolean(session.generatedWithAI),
    answers: Array.isArray(session.answers) ? session.answers : [],
    submittedCode: session.submittedCode || "",
    executionSummary: isDone ? session.executionSummary || null : null,
    aiFeedback: isDone ? session.aiFeedback || null : null,
    completedAt: session.completedAt || null,
    createdAt: session.createdAt,
    // Confidential rule: never send correctIndex or explanation while MCQ session is active
    questions: (session.questions || []).map((q, idx) => {
      if (session.practiceType === "coding") return q;
      const base = {
        index: q.index ?? idx,
        questionId: q.questionId || q.id || `pq-${idx}`,
        question: q.question,
        topic: q.topic || session.topic,
        difficulty: q.difficulty || session.difficulty,
        options: Array.isArray(q.options) ? q.options : [],
      };
      if (isDone) {
        base.correctIndex = q.correctIndex;
        base.explanation = q.explanation || "";
      }
      return base;
    }),
  };
}

// GET /api/practice/topics - Topic-wise catalog with descriptions and distributions
router.get("/topics", protect, async (req, res) => {
  const topics = getAvailablePracticeCounts();
  return res.json({ topics });
});

// GET /api/practice/coding/problems - Browse coding practice catalog
router.get("/coding/problems", protect, async (req, res) => {
  const topicFilter = String(req.query?.topic || "").trim().toLowerCase();
  const diffFilter = String(req.query?.difficulty || "").trim().toLowerCase();

  let list = CODING_QUESTIONS;
  if (topicFilter && topicFilter !== "all") {
    const token = topicFilter.split(" ")[0];
    list = list.filter((q) =>
      `${q.title} ${q.topic} ${(q.skills || []).join(" ")} ${(q.roles || []).join(" ")}`
        .toLowerCase()
        .includes(token)
    );
  }
  if (diffFilter && diffFilter !== "all" && diffFilter !== "mixed") {
    list = list.filter(
      (q) => String(q.difficulty || "").toLowerCase() === diffFilter
    );
  }

  return res.json({
    problems: list.map((q) => sanitizeCodingQuestionForClient(q)),
  });
});

// POST /api/practice/mcq/start - Generate an authenticated MCQ practice session
router.post("/mcq/start", protect, async (req, res) => {
  try {
    const requestedTopic = String(req.body?.topic || "Mixed").trim();
    const matchedTopic = getTopicByNameOrId(requestedTopic);
    const topicName = matchedTopic ? matchedTopic.name : requestedTopic;

    const difficulty = ["Easy", "Medium", "Hard", "Mixed"].includes(
      req.body?.difficulty
    )
      ? req.body.difficulty
      : "Mixed";

    const allowedLengths = [10, 20, 30, 50];
    const requestedCount = Number(req.body?.questionCount) || 10;
    const questionCount = allowedLengths.includes(requestedCount)
      ? requestedCount
      : Math.min(Math.max(Math.round(requestedCount), 5), 50);

    const allowedTimers = [0, 30, 60, 90];
    const requestedTimer = Number(req.body?.timerSecondsPerQuestion);
    const timerSecondsPerQuestion = allowedTimers.includes(requestedTimer)
      ? requestedTimer
      : 0;

    const isPersonalized = req.body?.practiceType === "personalized";
    let generatedWithAI = false;
    let questions = [];

    // Prepend active admin-managed MCQs matching topic & difficulty (edits never affect past sessions)
    try {
      const escapedTopic = String(topicName || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const mqFilter = {
        questionType: "mcq",
        isActive: true,
        category: new RegExp(`^${escapedTopic}$`, "i"),
      };
      if (difficulty && difficulty !== "Mixed") {
        mqFilter.difficulty = difficulty;
      }
      const adminMcqs = await ManagedQuestion.find(mqFilter)
        .sort({ updatedAt: -1 })
        .limit(questionCount)
        .lean();

      for (const mq of adminMcqs) {
        if (questions.length >= questionCount) break;
        if (!Array.isArray(mq.options) || mq.options.length < 2) continue;
        questions.push({
          index: questions.length,
          questionId: `admin-mcq-${mq._id}`,
          question: mq.question,
          topic: mq.category,
          difficulty: mq.difficulty || "Medium",
          options: mq.options.slice(0, 4),
          correctIndex:
            Number.isInteger(mq.correctIndex) && mq.correctIndex >= 0 && mq.correctIndex <= 3
              ? mq.correctIndex
              : 0,
          explanation: mq.explanation || "",
        });
      }
    } catch (mqErr) {
      console.warn("[Practice MCQ] Could not load admin MCQs:", mqErr?.message);
    }

    if (questions.length < questionCount && hasValidGeminiKey() && allowAiGeneration(req.user._id)) {
      try {
        const aiList = await generatePersonalizedMcqQuestions({
          role: `${topicName} Technical Interview`,
          difficulty: difficulty === "Mixed" ? "Medium" : difficulty,
          totalQuestions: Math.min(questionCount, 20),
          resumeText: isPersonalized
            ? String(req.body?.focusContext || "")
            : "",
          resumeSkills: [topicName],
        });
        if (Array.isArray(aiList) && aiList.length > 0) {
          const existingText = new Set(questions.map((q) => q.question));
          for (const q of aiList) {
            if (questions.length >= questionCount) break;
            if (!q?.question || existingText.has(q.question)) continue;
            existingText.add(q.question);
            questions.push({
              index: questions.length,
              questionId: q.questionId || `ai-mcq-${crypto.randomUUID()}`,
              question: q.question,
              topic: q.topic || topicName,
              difficulty: q.difficulty || (difficulty === "Mixed" ? "Medium" : difficulty),
              options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
              correctIndex:
                Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3
                  ? q.correctIndex
                  : 0,
              explanation: q.explanation || "",
            });
          }
          generatedWithAI = true;
        }
      } catch (aiErr) {
        console.warn("[Practice MCQ] Fallback to curated bank:", aiErr?.message || aiErr);
      }
    }

    if (questions.length < questionCount) {
      const fallback = getFallbackPracticeMcqs({
        topic: topicName,
        difficulty,
        count: questionCount,
      });
      const existingText = new Set(questions.map((q) => q.question));
      for (const item of fallback) {
        if (questions.length >= questionCount) break;
        if (!existingText.has(item.question)) {
          existingText.add(item.question);
          questions.push({
            ...item,
            index: questions.length,
          });
        }
      }
    }

    const sessionId = `ps-${crypto.randomUUID()}`;
    const session = await PracticeSession.create({
      sessionId,
      user: req.user._id,
      practiceType: isPersonalized ? "personalized" : "mcq",
      topic: topicName,
      difficulty,
      timerSecondsPerQuestion,
      totalQuestions: questions.length,
      answers: Array(questions.length).fill(-1),
      questions,
      generatedWithAI,
      status: "in_progress",
    });

    return res.status(201).json({
      session: sanitizeSessionForClient(session),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to start MCQ practice session.",
    });
  }
});

// POST /api/practice/mcq/:sessionId/draft - Persist selected MCQ answers
router.post("/mcq/:sessionId/draft", protect, async (req, res) => {
  try {
    const session = await PracticeSession.findOne({
      sessionId: String(req.params.sessionId),
      user: req.user._id,
    });
    if (!session) {
      return res.status(404).json({ message: "Practice session not found." });
    }
    if (session.status === "completed") {
      return res.status(409).json({ message: "Session is already submitted." });
    }
    const incoming = Array.isArray(req.body?.answers) ? req.body.answers : [];
    session.answers = Array.from({ length: session.totalQuestions }, (_, idx) => {
      const v = Number(incoming[idx]);
      return Number.isInteger(v) && v >= 0 && v <= 3 ? v : -1;
    });
    await session.save();
    return res.json({ saved: true });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Draft save failed." });
  }
});

// POST /api/practice/mcq/:sessionId/submit - Score MCQ practice session on backend & update progress
router.post("/mcq/:sessionId/submit", protect, async (req, res) => {
  try {
    const session = await PracticeSession.findOne({
      sessionId: String(req.params.sessionId),
      user: req.user._id,
    });
    if (!session) {
      return res.status(404).json({ message: "Practice session not found." });
    }
    if (session.status === "completed") {
      return res.status(409).json({
        alreadySubmitted: true,
        message: "This practice session has already been submitted.",
      });
    }

    const incoming = Array.isArray(req.body?.answers)
      ? req.body.answers
      : session.answers || [];
    const total = session.questions.length;
    const finalizedAnswers = Array.from({ length: total }, (_, idx) => {
      const v = Number(incoming[idx]);
      return Number.isInteger(v) && v >= 0 && v <= 3 ? v : -1;
    });

    let correctCount = 0;
    let attemptedCount = 0;
    const missedTopics = new Set();

    for (let i = 0; i < total; i += 1) {
      const q = session.questions[i];
      const picked = finalizedAnswers[i];
      if (picked >= 0) {
        attemptedCount += 1;
        if (picked === q.correctIndex) {
          correctCount += 1;
        } else if (q.topic) {
          missedTopics.add(q.topic);
        }
      } else if (q.topic) {
        missedTopics.add(q.topic);
      }
    }

    const incorrectCount = Math.max(0, attemptedCount - correctCount);
    const unansweredCount = Math.max(0, total - attemptedCount);
    const accuracyPct =
      attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
    const score = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const pointsEarned = correctCount * 10 + (score >= 80 ? 25 : 0);
    const timeTakenSeconds = Math.max(
      0,
      Math.round(Number(req.body?.timeTakenSeconds) || 0)
    );

    const weakList = Array.from(missedTopics).slice(0, 5);
    const aiFeedback = {
      overallPerformance:
        score >= 80
          ? `Strong command of ${session.topic} (${score}% score).`
          : score >= 50
          ? `Solid progress in ${session.topic} (${score}% score). Focus on the missed concepts below.`
          : `${session.topic} needs targeted revision (${score}% score). Review the explanations carefully.`,
      strongTopics: score >= 60 ? [session.topic] : [],
      weakTopics: weakList,
      commonMistakes:
        incorrectCount > 0
          ? [`Missed ${incorrectCount} attempted question(s) in ${session.topic}.`]
          : [],
      conceptsToImprove: weakList,
      recommendedTopics:
        weakList.length > 0 ? weakList : [session.topic],
      suggestedNextSession:
        score >= 80
          ? `Try Hard difficulty in ${session.topic} or switch to Coding Practice.`
          : `Re-practice ${session.topic} at ${session.difficulty} difficulty focusing on missed concepts.`,
    };

    session.answers = finalizedAnswers;
    session.attemptedQuestions = attemptedCount;
    session.correctCount = correctCount;
    session.incorrectCount = incorrectCount;
    session.unansweredCount = unansweredCount;
    session.accuracyPct = accuracyPct;
    session.score = score;
    session.pointsEarned = pointsEarned;
    session.timeTakenSeconds = timeTakenSeconds;
    session.aiFeedback = aiFeedback;
    session.status = "completed";
    session.completedAt = new Date();
    await session.save();

    await updateUserPracticeProgress({
      userId: req.user._id,
      practiceType: "mcq",
      topic: session.topic,
      mcqAttempted: attemptedCount,
      mcqCorrect: correctCount,
      score,
      pointsEarned,
    });

    return res.json({
      message: "Practice session submitted successfully.",
      session: sanitizeSessionForClient(session),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to submit practice session.",
    });
  }
});

// POST /api/practice/coding/start - Start a Coding Practice session for a specific problem
router.post("/coding/start", protect, async (req, res) => {
  try {
    const problemId = String(req.body?.problemId || "").trim();
    const language = normalizeLanguage(req.body?.language || "javascript");
    const problem =
      CODING_QUESTIONS.find((q) => q.id === problemId) ||
      CODING_QUESTIONS[0];

    const sanitized = sanitizeCodingQuestionForClient(problem);
    const sessionId = `pc-${crypto.randomUUID()}`;
    const session = await PracticeSession.create({
      sessionId,
      user: req.user._id,
      practiceType: "coding",
      topic: problem.topic || "Algorithms",
      difficulty: problem.difficulty || "Medium",
      language,
      totalQuestions: 1,
      questions: [sanitized],
      status: "in_progress",
    });

    return res.status(201).json({
      session: sanitizeSessionForClient(session),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to start coding practice session.",
    });
  }
});

// POST /api/practice/coding/:sessionId/run - Execute code via isolated external Judge0 sandbox
router.post("/coding/:sessionId/run", protect, async (req, res) => {
  try {
    const session = await PracticeSession.findOne({
      sessionId: String(req.params.sessionId),
      user: req.user._id,
    });
    if (!session) {
      return res.status(404).json({ message: "Coding practice session not found." });
    }
    const code = String(req.body?.code || "");
    if (!code.trim()) {
      return res.status(400).json({ message: "Please write code before running." });
    }
    const language = normalizeLanguage(req.body?.language || session.language);
    const qId = session.questions?.[0]?.id;
    const problem = CODING_QUESTIONS.find((q) => q.id === qId);
    if (!problem) {
      return res.status(404).json({ message: "Problem not found." });
    }

    const { sampleTestCases, hiddenTestCases } =
      splitSampleAndHiddenTestCases(problem);
    const customInput = req.body?.customInput;

    if (customInput !== undefined && String(customInput).trim() !== "") {
      const customEval = await evaluateCodingSubmission({
        code,
        language,
        testCases: [
          { input: String(customInput), expectedOutput: "", isHidden: false },
        ],
        includeHiddenDetails: true,
      });
      return res.json({
        mode: "custom",
        sampleResults: customEval.results,
        actualResults: [],
        compilationError: customEval.compilationError || "",
        executionStatus: customEval.executionStatus,
      });
    }

    const allCases = [...sampleTestCases, ...hiddenTestCases];
    const evalResult = await evaluateCodingSubmission({
      code,
      language,
      testCases: allCases,
      includeHiddenDetails: true,
    });

    const sampleResults = evalResult.results
      .slice(0, sampleTestCases.length)
      .map((r, i) => ({
        testCaseIndex: i + 1,
        input: r.input,
        expectedOutput: r.expectedOutput,
        actualOutput: r.actualOutput,
        passed: r.passed,
        statusDescription: r.statusDescription,
        time: r.time,
        memory: r.memory,
        stderr: r.stderr,
      }));

    // Strict privacy: never expose hidden inputs, expected outputs, or actual outputs
    const actualResults = evalResult.results
      .slice(sampleTestCases.length)
      .map((r, i) => ({
        testCaseIndex: i + 1,
        isHidden: true,
        passed: r.passed,
        statusDescription: r.statusDescription,
        time: r.time,
        memory: r.memory,
      }));

    return res.json({
      mode: "run",
      sampleResults,
      actualResults,
      passedCount: actualResults.filter((r) => r.passed).length,
      failedCount: actualResults.filter((r) => !r.passed).length,
      totalCount: actualResults.length,
      compilationError: evalResult.compilationError || "",
      executionStatus: evalResult.executionStatus,
    });
  } catch (error) {
    const status = error instanceof CodeExecutionError ? error.statusCode : 500;
    return res.status(status).json({
      message: error.message || "Code execution failed.",
    });
  }
});

// POST /api/practice/coding/:sessionId/submit - Finalize coding practice problem & save submission
router.post("/coding/:sessionId/submit", protect, async (req, res) => {
  try {
    const session = await PracticeSession.findOne({
      sessionId: String(req.params.sessionId),
      user: req.user._id,
    });
    if (!session) {
      return res.status(404).json({ message: "Coding practice session not found." });
    }
    if (session.status === "completed") {
      return res.status(409).json({
        alreadySubmitted: true,
        message: "This coding problem is already submitted.",
      });
    }

    const code = String(req.body?.code || "");
    if (!code.trim()) {
      return res.status(400).json({ message: "Code cannot be empty." });
    }
    const language = normalizeLanguage(req.body?.language || session.language);
    const problem = CODING_QUESTIONS.find(
      (q) => q.id === session.questions?.[0]?.id
    );
    if (!problem) {
      return res.status(404).json({ message: "Problem not found." });
    }

    const { hiddenTestCases } = splitSampleAndHiddenTestCases(problem);
    const evalResult = await evaluateCodingSubmission({
      code,
      language,
      testCases: hiddenTestCases,
      includeHiddenDetails: false,
    });

    const passedTests = evalResult.passedCount;
    const totalTests = evalResult.totalCount;
    const failedTests = Math.max(0, totalTests - passedTests);
    const score = evalResult.score;
    const solved = totalTests > 0 && passedTests === totalTests;
    const pointsEarned = passedTests * 5 + (solved ? 30 : 0);

    let aiFeedback = {
      overallPerformance: solved
        ? "All hidden test cases passed!"
        : `Passed ${passedTests}/${totalTests} hidden test cases (${evalResult.executionStatus}).`,
      strongTopics: solved ? [session.topic] : [],
      weakTopics: solved ? [] : [session.topic],
      commonMistakes: evalResult.compilationError
        ? [evalResult.compilationError]
        : failedTests > 0
        ? ["Edge cases or output formatting failed on hidden test cases."]
        : [],
      recommendedTopics: [session.topic],
    };

    if (hasValidGeminiKey()) {
      try {
        const aiRes = await generateInterviewFeedback({
          role: "Software Engineer",
          type: "Coding",
          difficulty: problem.difficulty,
          responses: [
            {
              question: problem.question,
              answer: code,
              passedTests,
              totalTests,
              language,
              executionStatus: evalResult.executionStatus,
            },
          ],
        });
        aiFeedback = {
          overallPerformance: aiRes.summary || aiFeedback.overallPerformance,
          strongTopics: aiRes.strengths || aiFeedback.strongTopics,
          weakTopics: aiRes.weaknesses || aiFeedback.weakTopics,
          commonMistakes: aiRes.weaknesses || aiFeedback.commonMistakes,
          recommendedTopics: aiRes.suggestions || [session.topic],
        };
      } catch {
        // Keep honest execution-based feedback when Gemini is unavailable
      }
    }

    const executionSummary = {
      totalTests,
      passedTests,
      failedTests,
      executionStatus: evalResult.executionStatus,
      compilationError: evalResult.compilationError || "",
      score,
    };

    session.language = language;
    session.submittedCode = code;
    session.attemptedQuestions = 1;
    session.correctCount = solved ? 1 : 0;
    session.incorrectCount = solved ? 0 : 1;
    session.accuracyPct = score;
    session.score = score;
    session.pointsEarned = pointsEarned;
    session.executionSummary = executionSummary;
    session.aiFeedback = aiFeedback;
    session.status = "completed";
    session.completedAt = new Date();
    await session.save();

    await PracticeSubmission.create({
      submissionId: `sub-${crypto.randomUUID()}`,
      sessionId: session.sessionId,
      user: req.user._id,
      practiceType: "coding",
      topic: session.topic,
      difficulty: session.difficulty,
      questionId: problem.id,
      questionTitle: problem.title,
      submittedCode: code,
      language,
      passedTests,
      failedTests,
      totalTests,
      executionStatus: evalResult.executionStatus,
      score,
      aiFeedback,
    });

    await updateUserPracticeProgress({
      userId: req.user._id,
      practiceType: "coding",
      topic: session.topic,
      codingAttempted: 1,
      codingSolved: solved ? 1 : 0,
      score,
      pointsEarned,
    });

    return res.json({
      message: solved
        ? "Solution accepted across all hidden test cases!"
        : "Submission saved.",
      session: sanitizeSessionForClient(session),
    });
  } catch (error) {
    const status = error instanceof CodeExecutionError ? error.statusCode : 500;
    return res.status(status).json({
      message: error.message || "Failed to submit coding solution.",
    });
  }
});

// POST /api/practice/personalized/recommendations - Recommend topics based on REAL MongoDB history
router.post("/personalized/recommendations", protect, async (req, res) => {
  try {
    const progress = await PracticeProgress.findOne({ user: req.user._id }).lean();
    const stats = Array.isArray(progress?.topicStats) ? progress.topicStats : [];

    const rankedWeak = stats
      .map((s) => {
        const total = (s.mcqAttempted || 0) + (s.codingAttempted || 0);
        const good = (s.mcqCorrect || 0) + (s.codingSolved || 0);
        const rate = total > 0 ? Math.round((good / total) * 100) : null;
        return { topic: s.topic, total, rate };
      })
      .filter((x) => x.rate !== null)
      .sort((a, b) => a.rate - b.rate);

    const weakTopics = rankedWeak.filter((x) => x.rate < 70).slice(0, 3);
    const strongTopics = rankedWeak.filter((x) => x.rate >= 70).slice(-3).reverse();

    const recommended =
      weakTopics.length > 0
        ? weakTopics.map((w) => ({
            topic: w.topic,
            accuracyPct: w.rate,
            reason: `Your accuracy in ${w.topic} is ${w.rate}% across ${w.total} attempt(s).`,
            suggestedDifficulty: w.rate < 45 ? "Easy" : "Medium",
          }))
        : PRACTICE_TOPICS.slice(0, 3).map((t) => ({
            topic: t.name,
            accuracyPct: null,
            reason: "Not yet practiced — start here to build your baseline.",
            suggestedDifficulty: "Easy",
          }));

    return res.json({
      hasHistory: rankedWeak.length > 0,
      weakTopics,
      strongTopics,
      recommendations: recommended,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to generate recommendations.",
    });
  }
});

// GET /api/practice/history - User-owned practice sessions with filtering
router.get("/history", protect, async (req, res) => {
  try {
    const query = { user: req.user._id, status: "completed" };
    if (req.query?.type && ["mcq", "coding", "personalized"].includes(req.query.type)) {
      query.practiceType = req.query.type;
    }
    if (req.query?.topic && req.query.topic !== "all") {
      query.topic = String(req.query.topic);
    }
    if (req.query?.difficulty && req.query.difficulty !== "all") {
      query.difficulty = String(req.query.difficulty);
    }
    if (req.query?.dateFrom || req.query?.dateTo) {
      query.createdAt = {};
      if (req.query.dateFrom) query.createdAt.$gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) query.createdAt.$lte = new Date(req.query.dateTo);
    }

    const sessions = await PracticeSession.find(query)
      .sort({ completedAt: -1, createdAt: -1 })
      .limit(100)
      .lean();

    return res.json({
      sessions: sessions.map((s) => ({
        sessionId: s.sessionId,
        practiceType: s.practiceType,
        topic: s.topic,
        difficulty: s.difficulty,
        totalQuestions: s.totalQuestions,
        attemptedQuestions: s.attemptedQuestions,
        correctCount: s.correctCount,
        accuracyPct: s.accuracyPct,
        score: s.score,
        pointsEarned: s.pointsEarned || 0,
        timeTakenSeconds: s.timeTakenSeconds || 0,
        completedAt: s.completedAt || s.updatedAt || s.createdAt,
      })),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch practice history.",
    });
  }
});

// GET /api/practice/session/:sessionId - Single user-owned practice result
router.get("/session/:sessionId", protect, async (req, res) => {
  try {
    const session = await PracticeSession.findOne({
      sessionId: String(req.params.sessionId),
      user: req.user._id,
    });
    if (!session) {
      return res.status(404).json({ message: "Practice session not found." });
    }
    return res.json({ session: sanitizeSessionForClient(session) });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch practice session.",
    });
  }
});

// GET /api/practice/progress - Aggregated real progress stats & chart series
router.get("/progress", protect, async (req, res) => {
  try {
    const [progress, recentSessions] = await Promise.all([
      PracticeProgress.findOne({ user: req.user._id }).lean(),
      PracticeSession.find({ user: req.user._id, status: "completed" })
        .sort({ completedAt: 1, createdAt: 1 })
        .limit(120)
        .lean(),
    ]);

    const stats = Array.isArray(progress?.topicStats) ? progress.topicStats : [];
    const topicPerformance = stats
      .map((s) => {
        const total = (s.mcqAttempted || 0) + (s.codingAttempted || 0);
        const good = (s.mcqCorrect || 0) + (s.codingSolved || 0);
        return {
          topic: s.topic,
          attempted: total,
          accuracyPct: total > 0 ? Math.round((good / total) * 100) : 0,
          points: s.totalPoints || 0,
        };
      })
      .sort((a, b) => b.accuracyPct - a.accuracyPct);

    const strongestTopic = topicPerformance[0]?.topic || null;
    const weakestTopic =
      topicPerformance.length > 1
        ? topicPerformance[topicPerformance.length - 1].topic
        : null;

    // Daily activity series from actual completed sessions
    const dailyMap = new Map();
    for (const s of recentSessions) {
      const day = new Date(s.completedAt || s.createdAt).toISOString().slice(0, 10);
      const entry = dailyMap.get(day) || { date: day, sessions: 0, avgScore: 0, _sum: 0 };
      entry.sessions += 1;
      entry._sum += Number(s.score) || 0;
      entry.avgScore = Math.round(entry._sum / entry.sessions);
      dailyMap.set(day, entry);
    }
    const dailyActivity = Array.from(dailyMap.values())
      .slice(-14)
      .map(({ date, sessions, avgScore }) => ({ date, sessions, avgScore }));

    const overallMcqAccuracy =
      progress?.totalMcqAttempted > 0
        ? Math.round((progress.totalMcqCorrect / progress.totalMcqAttempted) * 100)
        : 0;
    const codingSuccessRate =
      progress?.totalCodingAttempted > 0
        ? Math.round(
            (progress.totalCodingSolved / progress.totalCodingAttempted) * 100
          )
        : 0;

    return res.json({
      summary: {
        completedSessions: progress?.completedSessions || 0,
        totalMcqAttempted: progress?.totalMcqAttempted || 0,
        totalCodingAttempted: progress?.totalCodingAttempted || 0,
        overallMcqAccuracy,
        codingSuccessRate,
        strongestTopic,
        weakestTopic,
        currentStreak: progress?.currentStreak || 0,
        longestStreak: progress?.longestStreak || 0,
        totalPoints: progress?.totalPoints || 0,
      },
      topicPerformance,
      dailyActivity,
      leaderboardMetrics: {
        completedPracticeSessions: progress?.completedSessions || 0,
        mcqScoreTotal: progress?.mcqScoreSum || 0,
        codingScoreTotal: progress?.codingScoreSum || 0,
        totalPoints: progress?.totalPoints || 0,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load practice progress.",
    });
  }
});

module.exports = router;
