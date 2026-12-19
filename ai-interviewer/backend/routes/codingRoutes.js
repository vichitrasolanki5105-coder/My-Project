const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Interview = require("../models/Interview");
const Resume = require("../models/Resume");
const CodingChallenge = require("../models/CodingChallenge");
const { protect } = require("../middleware/authMiddleware");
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

    return res.json({
      config: {
        role,
        type: "Coding",
        difficulty,
        interviewMode: "coding",
        codingLanguage: language,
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

// POST /api/coding/run - Run candidate code in external sandbox against sample test cases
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

    const sampleCases = (challenge.testCases || []).filter((tc) => !tc.isHidden);
    const casesToRun =
      sampleCases.length > 0 ? sampleCases : (challenge.testCases || []).slice(0, 2);

    const evaluation = await evaluateCodingSubmission({
      code: String(code),
      language: normLang,
      testCases: casesToRun,
      includeHiddenDetails: false,
    });

    return res.json({
      mode: "sample",
      ...evaluation,
    });
  } catch (error) {
    const status = error instanceof CodeExecutionError ? error.statusCode : 500;
    return res.status(status).json({
      message: error.message || "Failed to run code.",
    });
  }
});

// POST /api/coding/submit - Evaluate candidate code in external sandbox against ALL test cases
router.post("/submit", protect, async (req, res) => {
  try {
    const { questionId, language, code } = req.body || {};
    if (!code || !String(code).trim()) {
      return res
        .status(400)
        .json({ message: "Please write some code before submitting." });
    }

    const challenge = await loadTestCasesForChallenge(questionId, req.user._id);
    if (!challenge) {
      return res.status(404).json({ message: "Coding problem not found." });
    }

    const normLang = normalizeLanguage(language);
    const evaluation = await evaluateCodingSubmission({
      code: String(code),
      language: normLang,
      testCases: challenge.testCases || [],
      includeHiddenDetails: false,
    });

    return res.json({
      mode: "submit",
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
