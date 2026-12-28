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
  splitSampleAndHiddenTestCases,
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
      draftCode: slot.locked ? "" : slot.draftCode || "",
      draftLanguage: slot.locked ? "" : slot.draftLanguage || "",
      language: slot.language || slot.draftLanguage || session.language || "javascript",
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
      overallDeadlineAt: session.overallDeadlineAt
        ? new Date(session.overallDeadlineAt).toISOString()
        : null,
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

// POST /api/coding/save-draft - Persist latest code & language per question without locking
router.post("/save-draft", protect, async (req, res) => {
  try {
    const { codingSessionId, questionIndex = 0, code = "", language } = req.body || {};
    if (!codingSessionId) {
      return res.json({ saved: false });
    }
    const session = await CodingSession.findOne({
      sessionId: String(codingSessionId),
      user: req.user._id,
    });
    if (!session) {
      return res.status(404).json({ message: "Coding session not found." });
    }
    const idx = Number(questionIndex);
    const slot = session.questions.find((q) => q.questionIndex === idx);
    if (!slot || slot.locked) {
      return res.json({ saved: false, locked: Boolean(slot?.locked) });
    }
    slot.draftCode = String(code ?? "");
    if (language) {
      slot.draftLanguage = normalizeLanguage(language);
    }
    await session.save();
    return res.json({ saved: true, questionIndex: idx });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to save code draft.",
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

// POST /api/coding/run - Separately evaluate Sample Test Cases (examples) AND 10 Actual (hidden) Test Cases (never locks or submits)
router.post("/run", protect, async (req, res) => {
  try {
    const {
      codingSessionId,
      questionIndex,
      questionId,
      language,
      code,
      customInput,
    } = req.body || {};
    if (!code || !String(code).trim()) {
      return res.status(400).json({ message: "Please write some code to run." });
    }

    const normLang = normalizeLanguage(language);
    const sourceCode = String(code);

    if (customInput !== undefined && String(customInput).trim() !== "") {
      const single = await executeInExternalSandbox({
        code: sourceCode,
        language: normLang,
        stdin: String(customInput),
      });

      const hasCompileErr = single.statusId === 6 || Boolean(single.compileOutput);
      const passedCustom = !hasCompileErr && !single.stderr && single.statusId === 3;
      const customResult = {
        testCaseIndex: 1,
        isHidden: false,
        input: String(customInput),
        expectedOutput: "(Custom Input)",
        actualOutput: single.stdout,
        passed: passedCustom,
        statusDescription: hasCompileErr
          ? "Compilation Error"
          : single.statusDescription || "Executed",
        stderr: single.stderr,
        compileOutput: single.compileOutput,
        time: single.time,
        memory: single.memory,
      };
      return res.json({
        mode: "custom",
        finalized: false,
        locked: false,
        language: normLang,
        passed: passedCustom,
        passedCount: passedCustom ? 1 : 0,
        totalCount: 1,
        score: passedCustom ? 100 : 0,
        executionStatus: hasCompileErr
          ? "Compilation Error"
          : single.statusDescription || "Executed",
        compilationError: single.compileOutput || "",
        sampleOutput: single.stdout || "",
        sampleResults: [customResult],
        samplePassedCount: passedCustom ? 1 : 0,
        sampleFailedCount: passedCustom ? 0 : 1,
        sampleTotalCount: 1,
        actualResults: [],
        actualPassedCount: 0,
        actualFailedCount: 0,
        actualTotalCount: 0,
        exampleResults: [],
        results: [customResult],
      });
    }

    const challenge = await loadTestCasesForChallenge(questionId, req.user._id);
    if (!challenge) {
      return res.status(404).json({ message: "Coding problem not found." });
    }

    const { sampleTestCases, hiddenTestCases } =
      splitSampleAndHiddenTestCases(challenge);

    // Deduplicate identical (input, expectedOutput) pairs before ONE official Judge0 batch submission
    const uniqueCases = [];
    const caseKeyToIndex = new Map();
    const getOrAddUniqueCase = (tc) => {
      const key = `${String(tc.input ?? "")}\u0000${String(
        tc.expectedOutput ?? ""
      )}`;
      if (caseKeyToIndex.has(key)) return caseKeyToIndex.get(key);
      const idx = uniqueCases.length;
      caseKeyToIndex.set(key, idx);
      uniqueCases.push({
        input: String(tc.input ?? ""),
        expectedOutput: String(tc.expectedOutput ?? ""),
        isHidden: false,
      });
      return idx;
    };

    const sampleMapIndices = sampleTestCases.map(getOrAddUniqueCase);
    const hiddenMapIndices = hiddenTestCases.map(getOrAddUniqueCase);

    const unifiedEval =
      uniqueCases.length > 0
        ? await evaluateCodingSubmission({
            code: sourceCode,
            language: normLang,
            testCases: uniqueCases,
            includeHiddenDetails: true,
          })
        : {
            language: normLang,
            passed: true,
            passedCount: 0,
            totalCount: 0,
            score: 0,
            executionStatus: "Accepted",
            compilationError: "",
            sampleOutput: "",
            results: [],
          };

    // Map back into Group 1: Sample Test Cases (visible examples ONLY)
    const sampleResults = sampleTestCases.map((tc, idx) => {
      const r = unifiedEval.results[sampleMapIndices[idx]] || unifiedEval.results[0] || {};
      const isCe = Boolean(unifiedEval.compilationError);
      return {
        testCaseIndex: idx + 1,
        exampleIndex: idx + 1,
        input: String(tc.input ?? ""),
        expectedOutput: String(tc.expectedOutput ?? ""),
        actualOutput: isCe ? "" : String(r.actualOutput ?? ""),
        passed: isCe ? false : Boolean(r.passed),
        statusId: isCe ? 6 : r.statusId,
        statusDescription: isCe
          ? "Compilation Error"
          : r.statusDescription || (r.passed ? "Accepted" : "Wrong Answer"),
        stderr: r.stderr || "",
        compileOutput: unifiedEval.compilationError || r.compileOutput || "",
        time: r.time ?? null,
        memory: r.memory ?? null,
      };
    });
    const samplePassedCount = sampleResults.filter((r) => r.passed).length;
    const sampleTotalCount = sampleResults.length;
    const sampleFailedCount = Math.max(0, sampleTotalCount - samplePassedCount);

    // Map back into Group 2: Exactly 10 Actual (Hidden) Test Cases — strictly confidential!
    const actualResults = hiddenTestCases.map((_, idx) => {
      const r = unifiedEval.results[hiddenMapIndices[idx]] || unifiedEval.results[0] || {};
      const isCe = Boolean(unifiedEval.compilationError);
      return {
        testCaseIndex: idx + 1,
        isHidden: true,
        passed: isCe ? false : Boolean(r.passed),
        statusId: isCe ? 6 : r.statusId,
        statusDescription: isCe
          ? "Compilation Error"
          : r.statusDescription || (r.passed ? "Accepted" : "Wrong Answer"),
        stderr: r.stderr || "",
        time: r.time ?? null,
        memory: r.memory ?? null,
      };
    });
    const actualPassedCount = actualResults.filter((r) => r.passed).length;
    const actualTotalCount = actualResults.length;
    const actualFailedCount = Math.max(0, actualTotalCount - actualPassedCount);
    const actualScore =
      actualTotalCount > 0
        ? Math.round((actualPassedCount / actualTotalCount) * 100)
        : 0;

    const legacyResults = hiddenTestCases.map((_, idx) => {
      const r = unifiedEval.results[hiddenMapIndices[idx]] || unifiedEval.results[0] || {};
      const isCe = Boolean(unifiedEval.compilationError);
      return {
        testCaseIndex: idx + 1,
        isHidden: true,
        input: "[Hidden]",
        expectedOutput: "[Hidden]",
        actualOutput: isCe
          ? ""
          : r.passed
          ? String(r.actualOutput ?? "")
          : "[Hidden output mismatch]",
        passed: isCe ? false : Boolean(r.passed),
        statusId: isCe ? 6 : r.statusId,
        statusDescription: isCe
          ? "Compilation Error"
          : r.statusDescription || (r.passed ? "Accepted" : "Wrong Answer"),
        stderr: r.stderr || "",
        compileOutput: unifiedEval.compilationError || "",
        time: r.time ?? null,
        memory: r.memory ?? null,
      };
    });

    const actualEval = {
      language: unifiedEval.language,
      executionStatus: unifiedEval.executionStatus,
      compilationError: unifiedEval.compilationError || "",
    };

    // Cache server-verified evaluation on CodingSession so Submit Code with identical code avoids redundant re-execution
    if (codingSessionId) {
      try {
        const sessionDoc = await CodingSession.findOne({
          sessionId: String(codingSessionId),
          user: req.user._id,
        });
        if (sessionDoc) {
          const targetIdx = Number(questionIndex);
          const slot =
            (Number.isFinite(targetIdx)
              ? sessionDoc.questions.find((q) => q.questionIndex === targetIdx)
              : null) ||
            sessionDoc.questions.find(
              (q) => q.questionId === String(questionId || "")
            );
          if (slot && !slot.locked) {
            slot.lastRunCode = sourceCode;
            slot.lastRunLanguage = normLang;
            slot.lastRunEvaluation = {
              language: normLang,
              passed:
                actualTotalCount > 0 &&
                actualPassedCount === actualTotalCount &&
                !actualEval.compilationError,
              passedCount: actualPassedCount,
              totalCount: actualTotalCount,
              score: actualScore,
              executionStatus: actualEval.executionStatus,
              compilationError: actualEval.compilationError || "",
              sampleOutput: sampleResults[0]?.actualOutput ?? "",
              results: legacyResults,
            };
            await sessionDoc.save();
          }
        }
      } catch {
        // Non-fatal cache write failure
      }
    }

    return res.json({
      mode: "run",
      finalized: false,
      locked: false,
      language: actualEval.language,
      passed:
        actualTotalCount > 0 &&
        actualPassedCount === actualTotalCount &&
        !actualEval.compilationError,
      passedCount: actualPassedCount,
      totalCount: actualTotalCount,
      score: actualScore,
      executionStatus: actualEval.executionStatus,
      compilationError: actualEval.compilationError || "",
      sampleOutput: sampleResults[0]?.actualOutput ?? "",
      sampleResults,
      samplePassedCount,
      sampleFailedCount,
      sampleTotalCount,
      actualResults,
      actualPassedCount,
      actualFailedCount,
      actualTotalCount,
      exampleResults: sampleResults,
      results: legacyResults,
    });
  } catch (error) {
    const status = error instanceof CodeExecutionError ? error.statusCode : 500;
    return res.status(status).json({
      message: error.message || "Failed to run code.",
      code: error instanceof CodeExecutionError ? error.code : "RUN_FAILED",
      provider: error instanceof CodeExecutionError ? error.provider : "",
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
    } else if (
      sessionSlot?.lastRunEvaluation &&
      sessionSlot.lastRunCode === rawCode &&
      sessionSlot.lastRunLanguage === normLang
    ) {
      // Reuse server-verified evaluation from the exact same code & language Run Code call
      evaluation = sessionSlot.lastRunEvaluation;
    } else {
      const { hiddenTestCases } = splitSampleAndHiddenTestCases(challenge);
      const evalCases =
        hiddenTestCases.length > 0 ? hiddenTestCases : allTestCases;
      evaluation = await evaluateCodingSubmission({
        code: rawCode,
        language: normLang,
        testCases: evalCases,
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

router.serializeCodingSessionPayload = serializeCodingSessionPayload;

module.exports = router;
