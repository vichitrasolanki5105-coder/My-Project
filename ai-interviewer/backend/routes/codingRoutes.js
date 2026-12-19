const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Interview = require("../models/Interview");
const Resume = require("../models/Resume");
const CodingChallenge = require("../models/CodingChallenge");
const CodingSession = require("../models/CodingSession");
const { protect } = require("../middleware/authMiddleware");

const DEADLINE_GRACE_MS = 8000;
const {
  CODING_LANGUAGES,
  normalizeLanguage,
  extractResumeSignals,
  getCodingQuestionById,
  sanitizeCodingQuestionForClient,
  getCodingQuestionsForSetup,
} = require("../data/codingQuestions");
const {
  hasValidGeminiKey,
  generatePersonalizedCodingQuestions,
} = require("../services/aiService");
const {
  CodeExecutionError,
  executeInExternalSandbox,
  evaluateCodingSubmission,
} = require("../services/codeExecutorService");

async function loadTestCasesForChallenge(questionId, userId) {
  const staticQuestion = getCodingQuestionById(questionId);
  if (staticQuestion) {
    return staticQuestion;
  }

  const aiChallenge = await CodingChallenge.findOne({
    challengeId: String(questionId || ""),
    user: userId,
  }).lean();

  return aiChallenge || null;
}

// POST /api/coding/setup - Generate role & resume personalized coding interview session
router.post("/setup", protect, async (req, res) => {
  try {
    const role = String(req.body?.role || "Full Stack Developer").trim();
    const difficulty = ["Easy", "Medium", "Hard"].includes(req.body?.difficulty)
      ? req.body.difficulty
      : "Medium";
    const language = normalizeLanguage(req.body?.language || "javascript");
    const useResume = req.body?.useResume !== false;
    const totalQuestions = Math.min(
      Math.max(Number(req.body?.questions || req.body?.totalQuestions || 3), 1),
      8
    );

    const parsedTimeLimit = Number(req.body?.questionTimeLimitSeconds);
    const questionTimeLimitSeconds = Number.isFinite(parsedTimeLimit)
      ? Math.min(Math.max(Math.round(parsedTimeLimit), 30), 600)
      : 300;

    // Fetch candidate's latest uploaded resume (or explicitly selected resumeId) & prior coding titles
    const requestedResumeId =
      useResume &&
      req.body?.resumeId &&
      mongoose.Types.ObjectId.isValid(String(req.body.resumeId))
        ? String(req.body.resumeId)
        : null;

    const [requestedResume, latestFallbackResume, pastCodingInterviews] =
      await Promise.all([
        requestedResumeId
          ? Resume.findOne({ _id: requestedResumeId, user: req.user._id }).lean()
          : Promise.resolve(null),
        useResume
          ? Resume.findOne({ user: req.user._id }).sort({ updatedAt: -1 }).lean()
          : Promise.resolve(null),
        Interview.find({ user: req.user._id, type: "Coding" })
          .sort({ createdAt: -1 })
          .limit(10)
          .select("responses.questionTitle responses.question")
          .lean(),
      ]);

    const latestResume = requestedResume || latestFallbackResume || null;
    const resumeSignals = latestResume
      ? extractResumeSignals({
          resumeText: latestResume.extractedText || "",
          resumeSkills: latestResume.skills || [],
          resumeProjects: latestResume.projects || [],
          resumeExperience: latestResume.experience || [],
        })
      : { skills: [], projects: [], experience: [], hasResume: false };

    const excludedTitles = [];
    for (const past of pastCodingInterviews) {
      for (const resp of past.responses || []) {
        if (resp?.questionTitle) {
          excludedTitles.push(resp.questionTitle);
        }
      }
    }

    let questionList = [];
    let generatedWithAI = false;

    // Attempt Gemini personalized question generation when API key is configured
    if (hasValidGeminiKey()) {
      try {
        const aiChallenges = await generatePersonalizedCodingQuestions({
          role,
          difficulty,
          language,
          totalQuestions,
          resumeText: latestResume?.extractedText || "",
          resumeSkills: resumeSignals.skills,
          resumeProjects: resumeSignals.projects,
          resumeExperience: resumeSignals.experience,
          excludedTitles,
        });

        const persistedDocs = await Promise.all(
          aiChallenges.map(async (item) => {
            const challengeId = `ai-${crypto.randomUUID()}`;
            await CodingChallenge.create({
              challengeId,
              user: req.user._id,
              role,
              title: item.title,
              difficulty: item.difficulty,
              topic: item.topic,
              question: item.question,
              constraints: item.constraints,
              examples: item.examples,
              testCases: item.testCases,
              starterCode: item.starterCode,
              resumeBased: Boolean(latestResume),
            });
            return sanitizeCodingQuestionForClient({
              ...item,
              challengeId,
            });
          })
        );

        questionList = persistedDocs;
        generatedWithAI = true;
      } catch (aiErr) {
        console.warn(
          "[Coding Setup] AI challenge generation fell back to role+resume bank:",
          aiErr?.message || aiErr
        );
      }
    }

    if (questionList.length < totalQuestions) {
      const remaining = totalQuestions - questionList.length;
      const usedTitles = questionList.map((q) => q.title).filter(Boolean);
      const fallbackQuestions = getCodingQuestionsForSetup({
        role,
        difficulty,
        language,
        totalQuestions: remaining,
        resumeText: latestResume?.extractedText || "",
        resumeSkills: resumeSignals.skills,
        resumeProjects: resumeSignals.projects,
        resumeExperience: resumeSignals.experience,
        excludedTitles: [...excludedTitles, ...usedTitles],
      });
      questionList = [...questionList, ...fallbackQuestions];
    }

    const questionMatchedSkills = Array.from(
      new Set(
        questionList.flatMap((q) =>
          Array.isArray(q.matchedSkills) ? q.matchedSkills : []
        )
      )
    );
    const effectiveSkillsMatched =
      questionMatchedSkills.length > 0
        ? questionMatchedSkills
        : resumeSignals.skills;

    const topSkillsSummary =
      effectiveSkillsMatched.length > 0
        ? ` (${effectiveSkillsMatched.slice(0, 4).join(", ")})`
        : "";

    const notice = latestResume
      ? `Personalized using your latest resume (${latestResume.fileName}) and ${role} role${topSkillsSummary}.`
      : `No uploaded resume found. Generated coding challenges strictly tailored for ${role}.`;

    const codingSessionId = `cs-${crypto.randomUUID()}`;
    const startNow = new Date();
    const initialDeadline = new Date(
      startNow.getTime() + questionTimeLimitSeconds * 1000
    );
    const overallDeadlineAt = new Date(
      startNow.getTime() +
        Math.max(questionList.length, 1) * questionTimeLimitSeconds * 1000
    );

    const sessionSlots = questionList.map((q, idx) => ({
      questionIndex: idx,
      questionId: String(q.id || ""),
      title: String(q.title || ""),
      difficulty: String(q.difficulty || difficulty),
      topic: String(q.topic || ""),
      question: String(q.question || ""),
      constraints: Array.isArray(q.constraints) ? q.constraints : [],
      examples: Array.isArray(q.examples) ? q.examples : [],
      sampleTestCases: Array.isArray(q.sampleTestCases)
        ? q.sampleTestCases
        : [],
      totalTestCasesCount: Number(q.totalTestCasesCount) || 10,
      starterCode: q.starterCode || {},
      resumeBased: Boolean(q.resumeBased),
      matchedSkills: Array.isArray(q.matchedSkills) ? q.matchedSkills : [],
      startedAt: idx === 0 ? startNow : null,
      deadlineAt: idx === 0 ? initialDeadline : null,
      locked: false,
      autoSubmitted: false,
    }));

    // Supersede any stale uncompleted sessions when explicitly starting a new session
    await CodingSession.updateMany(
      { user: req.user._id, completed: false, exited: false },
      { $set: { exited: true } }
    );

    await CodingSession.create({
      sessionId: codingSessionId,
      user: req.user._id,
      role,
      difficulty,
      language,
      questionTimeLimitSeconds,
      overallDeadlineAt,
      codingNotice: notice,
      resumeUsed: Boolean(latestResume),
      resumeRef: latestResume?._id || null,
      resumeFileName: latestResume?.fileName || "",
      skillsMatched: effectiveSkillsMatched,
      projectsMatched: resumeSignals.projects,
      generatedWithAI,
      completed: false,
      exited: false,
      questions: sessionSlots,
    });

    return res.json({
      config: {
        role,
        type: "Coding",
        difficulty,
        interviewMode: "coding",
        codingLanguage: language,
        codingSessionId,
        questionTimeLimitSeconds,
        questions: String(questionList.length),
        totalQuestions: questionList.length,
        generatedWithAI,
      },
      resumePersonalization: {
        resumeUsed: Boolean(latestResume),
        resumeId: latestResume?._id || null,
        resumeFileName: latestResume?.fileName || "",
        skillsMatched: effectiveSkillsMatched,
        projectsMatched: resumeSignals.projects,
      },
      notice,
      supportedLanguages: CODING_LANGUAGES,
      questionList,
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to initialize Coding Interview setup.",
    });
  }
});

function serializeCodingSessionPayload(session) {
  const now = Date.now();
  const limitSec = Number(session.questionTimeLimitSeconds) || 300;
  const overallRemainingSeconds = session.overallDeadlineAt
    ? Math.max(0, Math.floor((new Date(session.overallDeadlineAt).getTime() - now) / 1000))
    : Math.max(0, (session.questions?.length || 1) * limitSec);

  const slots = Array.isArray(session.questions) ? session.questions : [];
  const questionList = slots.map((slot) => ({
    id: slot.questionId,
    title: slot.title,
    difficulty: slot.difficulty,
    topic: slot.topic,
    question: slot.question,
    constraints: Array.isArray(slot.constraints) ? slot.constraints : [],
    examples: Array.isArray(slot.examples) ? slot.examples : [],
    sampleTestCases: Array.isArray(slot.sampleTestCases)
      ? slot.sampleTestCases
      : [],
    totalTestCasesCount: Number(slot.totalTestCasesCount) || 10,
    starterCode: slot.starterCode || {},
    resumeBased: Boolean(slot.resumeBased),
    matchedSkills: Array.isArray(slot.matchedSkills) ? slot.matchedSkills : [],
  }));

  const questionStates = slots.map((slot) => {
    const remainingSeconds = slot.locked
      ? 0
      : slot.deadlineAt
      ? Math.max(0, Math.floor((new Date(slot.deadlineAt).getTime() - now) / 1000))
      : limitSec;

    return {
      questionIndex: slot.questionIndex,
      questionId: slot.questionId,
      locked: Boolean(slot.locked),
      autoSubmitted: Boolean(slot.autoSubmitted),
      submittedCode: slot.locked ? slot.submittedCode || "" : "",
      language: slot.language || session.language || "javascript",
      timeTakenSeconds: Number(slot.timeTakenSeconds) || 0,
      remainingSeconds,
      submission: slot.locked
        ? {
            mode: "submit",
            finalized: true,
            locked: true,
            autoSubmitted: Boolean(slot.autoSubmitted),
            message: slot.autoSubmitted
              ? "Time is up! Your code has been automatically submitted."
              : "Question Submitted Successfully",
            language: slot.language || session.language || "javascript",
            passed:
              Number(slot.totalCount) > 0 &&
              Number(slot.passedCount) === Number(slot.totalCount),
            passedCount: Number(slot.passedCount) || 0,
            totalCount: Number(slot.totalCount) || 0,
            score: Number(slot.score) || 0,
            executionStatus: slot.executionStatus || "Submitted",
            compilationError: slot.compilationError || "",
            results: Array.isArray(slot.results) ? slot.results : [],
          }
        : null,
    };
  });

  const firstUnsubmittedIndex = questionStates.findIndex((q) => !q.locked);

  return {
    config: {
      role: session.role,
      type: "Coding",
      difficulty: session.difficulty,
      interviewMode: "coding",
      codingLanguage: session.language || "javascript",
      codingSessionId: session.sessionId,
      questionTimeLimitSeconds: limitSec,
      overallRemainingSeconds,
      questions: String(questionList.length),
      totalQuestions: questionList.length,
      generatedWithAI: Boolean(session.generatedWithAI),
    },
    resumePersonalization: {
      resumeUsed: Boolean(session.resumeUsed),
      resumeId: session.resumeRef || null,
      resumeFileName: session.resumeFileName || "",
      skillsMatched: Array.isArray(session.skillsMatched)
        ? session.skillsMatched
        : [],
      projectsMatched: Array.isArray(session.projectsMatched)
        ? session.projectsMatched
        : [],
    },
    notice: session.codingNotice || "",
    questionList,
    questionStates,
    initialQuestionIndex: firstUnsubmittedIndex >= 0 ? firstUnsubmittedIndex : 0,
  };
}

// GET /api/coding/session/active - Restore active CodingSession & locked questions across page refresh / re-login
router.get("/session/active", protect, async (req, res) => {
  try {
    const session = await CodingSession.findOne({
      user: req.user._id,
      completed: false,
      exited: false,
    }).sort({ updatedAt: -1 });

    if (!session || !Array.isArray(session.questions) || session.questions.length === 0) {
      return res.json({ active: false, session: null });
    }

    return res.json({
      active: true,
      session: serializeCodingSessionPayload(session),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load active coding session.",
    });
  }
});

// GET /api/coding/session/:sessionId - Restore specific CodingSession by sessionId
router.get("/session/:sessionId", protect, async (req, res) => {
  try {
    const session = await CodingSession.findOne({
      sessionId: String(req.params.sessionId),
      user: req.user._id,
    });
    if (!session) {
      return res.status(404).json({ message: "Coding session not found." });
    }
    return res.json({
      active: !session.completed && !session.exited,
      completed: Boolean(session.completed),
      session: serializeCodingSessionPayload(session),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load coding session.",
    });
  }
});

// POST /api/coding/session/:sessionId/exit - Mark session exited when candidate leaves test intentionally
router.post("/session/:sessionId/exit", protect, async (req, res) => {
  try {
    const session = await CodingSession.findOne({
      sessionId: String(req.params.sessionId),
      user: req.user._id,
    });
    if (session && !session.completed) {
      session.exited = true;
      await session.save();
    }
    return res.json({ exited: true });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to exit coding session.",
    });
  }
});

// POST /api/coding/question-start - Record backend start/deadline timestamp for a question
router.post("/question-start", protect, async (req, res) => {
  try {
    const { codingSessionId, questionIndex = 0, questionId } = req.body || {};
    if (!codingSessionId) {
      return res.json({ tracked: false });
    }

    const session = await CodingSession.findOne({
      sessionId: String(codingSessionId),
      user: req.user._id,
    });
    if (!session) {
      return res.status(404).json({ message: "Coding session not found." });
    }

    const idx = Number(questionIndex);
    const slot =
      session.questions.find((q) => q.questionIndex === idx) ||
      session.questions.find((q) => q.questionId === String(questionId || ""));

    if (!slot) {
      return res.status(404).json({ message: "Question slot not found." });
    }

    if (!slot.startedAt) {
      const now = new Date();
      slot.startedAt = now;
      slot.deadlineAt = new Date(
        now.getTime() + (session.questionTimeLimitSeconds || 300) * 1000
      );
      await session.save();
    }

    return res.json({
      tracked: true,
      questionIndex: slot.questionIndex,
      startedAt: slot.startedAt,
      deadlineAt: slot.deadlineAt,
      locked: Boolean(slot.locked),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to record question start.",
    });
  }
});

// POST /api/coding/run - Run candidate code against sample examples AND all 10 test cases (never locks or submits)
router.post("/run", protect, async (req, res) => {
  try {
    const { questionId, language, code, customInput } = req.body || {};
    if (!code || !String(code).trim()) {
      return res.status(400).json({ message: "Please write some code to run." });
    }

    const normLang = normalizeLanguage(language);

    if (customInput !== undefined && String(customInput).trim() !== "") {
      const single = await executeInExternalSandbox({
        code: String(code),
        language: normLang,
        stdin: String(customInput),
      });

      const hasCompileErr = single.statusId === 6 || Boolean(single.compileOutput);
      return res.json({
        mode: "custom",
        language: normLang,
        passed: !hasCompileErr && !single.stderr,
        passedCount: !hasCompileErr && !single.stderr ? 1 : 0,
        totalCount: 1,
        score: !hasCompileErr && !single.stderr ? 100 : 0,
        executionStatus: hasCompileErr
          ? "Compilation Error"
          : single.statusDescription || "Executed",
        compilationError: single.compileOutput || "",
        sampleOutput: single.stdout || "",
        exampleResults: [],
        results: [
          {
            testCaseIndex: 1,
            isHidden: false,
            input: String(customInput),
            expectedOutput: "(Custom Input)",
            actualOutput: single.stdout,
            passed: !hasCompileErr && !single.stderr,
            statusDescription: single.statusDescription,
            stderr: single.stderr,
            compileOutput: single.compileOutput,
            time: single.time,
            memory: single.memory,
          },
        ],
      });
    }

    const challenge = await loadTestCasesForChallenge(questionId, req.user._id);
    if (!challenge) {
      return res.status(404).json({ message: "Coding problem not found." });
    }

    const allTestCases = Array.isArray(challenge.testCases)
      ? challenge.testCases
      : [];
    const challengeExamples = Array.isArray(challenge.examples)
      ? challenge.examples.slice(0, 3)
      : [];

    // Execute all problem test cases (1..10, including hidden cases) + any extra unique example inputs
    const combinedCases = allTestCases.map((tc) => ({
      input: String(tc.input ?? ""),
      expectedOutput: String(tc.expectedOutput ?? ""),
      isHidden: Boolean(tc.isHidden),
    }));

    for (const ex of challengeExamples) {
      const exInput = String(ex?.input ?? "");
      if (!combinedCases.some((c) => c.input === exInput)) {
        combinedCases.push({
          input: exInput,
          expectedOutput: String(ex?.output ?? ""),
          isHidden: false,
          isExampleOnly: true,
        });
      }
    }

    const fullRun = await evaluateCodingSubmission({
      code: String(code),
      language: normLang,
      testCases: combinedCases,
      includeHiddenDetails: false,
    });

    // Slice back to the problem's 10 test cases (never exposing hidden inputs/expected outputs)
    const testCaseResults = fullRun.results.slice(0, allTestCases.length);
    const tcPassedCount = testCaseResults.filter((r) => r.passed).length;
    const tcTotalCount = allTestCases.length || testCaseResults.length;
    const tcScore =
      tcTotalCount > 0 ? Math.round((tcPassedCount / tcTotalCount) * 100) : 0;

    // Map actual executed Example 1..3 outputs for the Output tab
    const sampleResults = testCaseResults.filter((r) => !r.isHidden);
    const examplesSource =
      challengeExamples.length > 0
        ? challengeExamples
        : sampleResults.slice(0, 3).map((r) => ({
            input: r.input,
            output: r.expectedOutput,
          }));

    const exampleResults = examplesSource.map((ex, exIdx) => {
      const exInput = String(ex?.input ?? "");
      const matched =
        fullRun.results.find((r) => !r.isHidden && r.input === exInput) ||
        fullRun.results[exIdx] ||
        null;

      return {
        exampleIndex: exIdx + 1,
        input: exInput,
        expectedOutput: String(ex?.output ?? matched?.expectedOutput ?? ""),
        actualOutput: matched ? matched.actualOutput : "",
        passed: matched ? Boolean(matched.passed) : false,
        statusDescription: matched
          ? matched.statusDescription
          : fullRun.executionStatus,
        stderr: matched ? matched.stderr : "",
        compileOutput: matched ? matched.compileOutput : fullRun.compilationError || "",
        time: matched ? matched.time : null,
        memory: matched ? matched.memory : null,
      };
    });

    return res.json({
      mode: "run",
      finalized: false,
      locked: false,
      language: fullRun.language,
      passed:
        tcTotalCount > 0 &&
        tcPassedCount === tcTotalCount &&
        !fullRun.compilationError,
      passedCount: tcPassedCount,
      totalCount: tcTotalCount,
      score: tcScore,
      executionStatus: fullRun.executionStatus,
      compilationError: fullRun.compilationError || "",
      sampleOutput:
        exampleResults[0]?.actualOutput ?? fullRun.sampleOutput ?? "",
      exampleResults,
      results: testCaseResults,
    });
  } catch (error) {
    const status = error instanceof CodeExecutionError ? error.statusCode : 500;
    return res.status(status).json({
      message: error.message || "Failed to run code.",
    });
  }
});

// POST /api/coding/submit - Validate deadline, prevent duplicates & evaluate ALL 10 test cases
router.post("/submit", protect, async (req, res) => {
  try {
    const {
      codingSessionId,
      questionIndex,
      questionId,
      language,
      code,
      autoSubmitted = false,
      timeTakenSeconds,
    } = req.body || {};

    const rawCode = String(code ?? "");
    const isAuto = Boolean(autoSubmitted);

    if (!isAuto && !rawCode.trim()) {
      return res
        .status(400)
        .json({ message: "Please write some code before submitting." });
    }

    const challenge = await loadTestCasesForChallenge(questionId, req.user._id);
    if (!challenge) {
      return res.status(404).json({ message: "Coding problem not found." });
    }

    let sessionDoc = null;
    let sessionSlot = null;

    if (codingSessionId) {
      sessionDoc = await CodingSession.findOne({
        sessionId: String(codingSessionId),
        user: req.user._id,
      });

      if (!sessionDoc) {
        return res.status(404).json({ message: "Coding session not found." });
      }

      const targetIdx = Number(questionIndex);
      sessionSlot =
        (Number.isFinite(targetIdx)
          ? sessionDoc.questions.find((q) => q.questionIndex === targetIdx)
          : null) ||
        sessionDoc.questions.find((q) => q.questionId === String(questionId || ""));

      if (sessionSlot?.locked) {
        return res.status(409).json({
          alreadySubmitted: true,
          message: "Question is permanently locked and already submitted.",
        });
      }

      const nowMs = Date.now();
      const questionExpired =
        sessionSlot?.deadlineAt &&
        nowMs > new Date(sessionSlot.deadlineAt).getTime() + DEADLINE_GRACE_MS;
      const overallExpired =
        sessionDoc?.overallDeadlineAt &&
        nowMs >
          new Date(sessionDoc.overallDeadlineAt).getTime() + DEADLINE_GRACE_MS;

      if (!isAuto && (questionExpired || overallExpired)) {
        return res.status(403).json({
          deadlineExpired: true,
          message: overallExpired
            ? "Overall assessment time has expired. Manual submission is locked."
            : "Time limit has expired for this question. Manual submission is locked.",
        });
      }
    }

    const normLang = normalizeLanguage(language);
    const allTestCases = challenge.testCases || [];

    let evaluation;
    if (!rawCode.trim()) {
      // Timeout auto-submit when candidate wrote no code
      evaluation = {
        language: normLang,
        passed: false,
        passedCount: 0,
        totalCount: allTestCases.length,
        score: 0,
        executionStatus: "Time Expired (No Code Submitted)",
        compilationError: "",
        sampleOutput: "",
        results: allTestCases.map((tc, idx) => ({
          testCaseIndex: idx + 1,
          isHidden: Boolean(tc.isHidden),
          input: tc.isHidden ? "[Hidden]" : tc.input,
          expectedOutput: tc.isHidden ? "[Hidden]" : tc.expectedOutput,
          actualOutput: "",
          passed: false,
          statusId: 4,
          statusDescription: "Not Attempted",
          stderr: "",
          compileOutput: "",
          time: null,
          memory: null,
        })),
      };
    } else {
      evaluation = await evaluateCodingSubmission({
        code: rawCode,
        language: normLang,
        testCases: allTestCases,
        includeHiddenDetails: false,
      });
    }

    if (sessionDoc && sessionSlot) {
      sessionSlot.locked = true;
      sessionSlot.submittedAt = new Date();
      sessionSlot.autoSubmitted = isAuto;
      sessionSlot.submittedCode = rawCode;
      sessionSlot.language = normLang;
      sessionSlot.executionStatus = evaluation.executionStatus;
      sessionSlot.compilationError = evaluation.compilationError || "";
      sessionSlot.passedCount = evaluation.passedCount;
      sessionSlot.totalCount = evaluation.totalCount;
      sessionSlot.score = evaluation.score;
      sessionSlot.results = evaluation.results;
      if (Number.isFinite(Number(timeTakenSeconds))) {
        sessionSlot.timeTakenSeconds = Math.max(
          0,
          Math.round(Number(timeTakenSeconds))
        );
      }
      await sessionDoc.save();
    }

    return res.json({
      mode: "submit",
      finalized: true,
      locked: true,
      autoSubmitted: isAuto,
      message: isAuto
        ? "Time is up! Your code has been automatically submitted."
        : "Question Submitted Successfully",
      questionId: challenge.id || challenge.challengeId,
      ...evaluation,
    });
  } catch (error) {
    const status = error instanceof CodeExecutionError ? error.statusCode : 500;
    return res.status(status).json({
      message: error.message || "Failed to evaluate submission.",
    });
  }
});

module.exports = router;
