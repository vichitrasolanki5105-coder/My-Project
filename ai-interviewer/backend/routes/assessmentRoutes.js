const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const AssessmentSession = require("../models/AssessmentSession");
const CodingSession = require("../models/CodingSession");
const CodingChallenge = require("../models/CodingChallenge");
const Interview = require("../models/Interview");
const Resume = require("../models/Resume");
const { protect } = require("../middleware/authMiddleware");
const {
  normalizeLanguage,
  extractResumeSignals,
  sanitizeCodingQuestionForClient,
  getCodingQuestionsForSetup,
} = require("../data/codingQuestions");
const {
  sanitizeMcqForClient,
  getMcqQuestionsForSetup,
} = require("../data/mcqQuestions");
const { getQuestionsForSetup } = require("../data/questionBank");
const { serializeCodingSessionPayload } = require("./codingRoutes");
const {
  getAppBaseUrl,
  dispatchEmailInBackground,
} = require("../services/emailService");
const {
  buildInterviewCompletionEmail,
  buildPerformanceReportEmail,
} = require("../services/emailTemplates");
const {
  hasValidGeminiKey,
  generatePersonalizedCodingQuestions,
  generatePersonalizedMcqQuestions,
  generateVoiceWrittenStageQuestions,
  evaluateSingleWrittenVoiceAnswer,
  generateAssessmentFinalSummary,
} = require("../services/aiService");

function getPerformanceLabel(score) {
  const s = Number(score) || 0;
  if (s >= 80) return "Excellent";
  if (s >= 60) return "Good";
  if (s >= 40) return "Average";
  return "Keep Practicing";
}

function serializeAssessmentForClient(assessment, codingSessionDoc = null) {
  const mcqLocked = Boolean(assessment.mcq?.locked);
  const codingLocked = Boolean(assessment.coding?.locked);
  const voiceLocked = Boolean(assessment.voiceWritten?.locked);

  return {
    assessmentId: assessment.assessmentId,
    role: assessment.role,
    mockMode: assessment.mockMode || "combined",
    selectedTopics: Array.isArray(assessment.selectedTopics)
      ? assessment.selectedTopics
      : [],
    difficulty: assessment.difficulty,
    codingLanguage: assessment.codingLanguage,
    questionTimeLimitSeconds: assessment.questionTimeLimitSeconds,
    currentStage: assessment.currentStage,
    generatedWithAI: Boolean(assessment.generatedWithAI),
    resumePersonalization: {
      resumeUsed: Boolean(assessment.resumeUsed),
      resumeId: assessment.resumeRef || null,
      resumeFileName: assessment.resumeFileName || "",
      skillsMatched: Array.isArray(assessment.resumeSkills)
        ? assessment.resumeSkills
        : [],
      projectsMatched: Array.isArray(assessment.resumeProjects)
        ? assessment.resumeProjects
        : [],
    },
    notice: assessment.codingNotice || "",
    mcq: {
      submitted: Boolean(assessment.mcq?.submitted),
      locked: mcqLocked,
      submittedAt: assessment.mcq?.submittedAt || null,
      currentQuestionIndex: Number(assessment.mcq?.currentQuestionIndex) || 0,
      questionDurationSeconds:
        Number(assessment.mcq?.questionDurationSeconds) || 60,
      questionDeadlines: Array.isArray(assessment.mcq?.questionDeadlines)
        ? assessment.mcq.questionDeadlines.map((d) =>
            d ? new Date(d).toISOString() : null
          )
        : [],
      totalQuestions:
        assessment.mcq?.totalQuestions ||
        (assessment.mcq?.questions || []).length,
      answers: Array.isArray(assessment.mcq?.answers)
        ? assessment.mcq.answers
        : [],
      correctCount: mcqLocked ? assessment.mcq?.correctCount || 0 : null,
      incorrectCount: mcqLocked ? assessment.mcq?.incorrectCount || 0 : null,
      score: mcqLocked ? assessment.mcq?.score || 0 : null,
      // Confidential rule: NEVER expose correctIndex or explanation before MCQ is locked/submitted
      questions: (assessment.mcq?.questions || []).map((q) =>
        sanitizeMcqForClient(q, { revealAnswers: mcqLocked })
      ),
    },
    coding: {
      codingSessionId: assessment.coding?.codingSessionId || "",
      startedAt: assessment.coding?.startedAt
        ? new Date(assessment.coding.startedAt).toISOString()
        : null,
      overallDeadlineAt: assessment.coding?.overallDeadlineAt
        ? new Date(assessment.coding.overallDeadlineAt).toISOString()
        : null,
      totalDurationSeconds:
        Number(assessment.coding?.totalDurationSeconds) || 3600,
      submitted: Boolean(assessment.coding?.submitted),
      locked: codingLocked,
      submittedAt: assessment.coding?.submittedAt || null,
      totalQuestions: assessment.coding?.totalQuestions || 0,
      passedTests: assessment.coding?.passedTests || 0,
      failedTests: assessment.coding?.failedTests || 0,
      totalTests: assessment.coding?.totalTests || 0,
      score: codingLocked ? assessment.coding?.score || 0 : null,
      questionResults: codingLocked
        ? assessment.coding?.questionResults || []
        : [],
      session:
        !codingLocked && codingSessionDoc
          ? serializeCodingSessionPayload(codingSessionDoc)
          : null,
    },
    voiceWritten: {
      submitted: Boolean(assessment.voiceWritten?.submitted),
      locked: voiceLocked,
      submittedAt: assessment.voiceWritten?.submittedAt || null,
      currentQuestionIndex:
        Number(assessment.voiceWritten?.currentQuestionIndex) || 0,
      questionDurationSeconds:
        Number(assessment.voiceWritten?.questionDurationSeconds) || 120,
      questionDeadlines: Array.isArray(
        assessment.voiceWritten?.questionDeadlines
      )
        ? assessment.voiceWritten.questionDeadlines.map((d) =>
            d ? new Date(d).toISOString() : null
          )
        : [],
      totalQuestions:
        assessment.voiceWritten?.totalQuestions ||
        (assessment.voiceWritten?.questions || []).length,
      answeredCount: assessment.voiceWritten?.answeredCount || 0,
      score: voiceLocked ? assessment.voiceWritten?.score || 0 : null,
      communicationFeedback:
        assessment.voiceWritten?.communicationFeedback || "",
      technicalFeedback: assessment.voiceWritten?.technicalFeedback || "",
      strengths: assessment.voiceWritten?.strengths || [],
      improvements: assessment.voiceWritten?.improvements || [],
      questions: (assessment.voiceWritten?.questions || []).map((q) => ({
        index: q.index,
        question: q.question,
        topic: q.topic || "",
        category: q.category || "Technical",
        difficulty: q.difficulty || assessment.difficulty,
        sourceType: q.sourceType || "",
        answer: q.answer || "",
        answerMethod: q.answerMethod || "",
        answered: Boolean(q.answered),
        score: q.answered ? q.score : null,
        feedback: q.answered ? q.feedback : "",
        relevance: q.answered ? q.relevance : "",
        clarity: q.answered ? q.clarity : "",
        communication: q.answered ? q.communication : "",
        completeness: q.answered ? q.completeness : "",
        strengths: q.answered ? q.strengths || [] : [],
        improvements: q.answered ? q.improvements || [] : [],
        improvedAnswer: q.answered ? q.improvedAnswer || "" : "",
      })),
    },
    finalResult: assessment.finalResult || null,
    completedInterviewId: assessment.completedInterviewId || null,
  };
}

// POST /api/assessment/setup - Initialize Stage 1 (MCQ), Stage 2 (Coding) & Stage 3 (Written & Voice)
router.post("/setup", protect, async (req, res) => {
  try {
    const role = String(req.body?.role || "Full Stack Developer").trim();
    const rawMockMode = String(req.body?.mockMode || "").trim().toLowerCase();
    const isExplicitMode = ["resume", "topic", "combined"].includes(rawMockMode);
    const mockMode = isExplicitMode
      ? rawMockMode
      : req.body?.useResume !== false
      ? "resume"
      : "topic";
    const selectedTopics = Array.isArray(req.body?.selectedTopics)
      ? Array.from(
          new Set(
            req.body.selectedTopics
              .map((t) => String(t || "").trim())
              .filter(Boolean)
          )
        )
      : [];
    const difficulty = ["Easy", "Medium", "Hard", "Mixed"].includes(
      req.body?.difficulty
    )
      ? req.body.difficulty
      : "Medium";
    const aiDifficulty = difficulty === "Mixed" ? "Medium" : difficulty;
    const codingLanguage = normalizeLanguage(
      req.body?.language || req.body?.codingLanguage || "javascript"
    );
    const useResume =
      mockMode === "topic" ? false : req.body?.useResume !== false;

    if (isExplicitMode && mockMode === "topic" && selectedTopics.length === 0) {
      return res.status(400).json({
        message: "Please select at least one topic for Topic-Wise Mock Interview.",
      });
    }
    if (isExplicitMode && mockMode === "combined" && selectedTopics.length === 0) {
      return res.status(400).json({
        message: "Please select at least one topic for Combined Mock Interview.",
      });
    }

    const mcqCount = Math.min(Math.max(Number(req.body?.mcqCount) || 20, 3), 25);
    const codingCount = Math.min(
      Math.max(Number(req.body?.codingCount) || 2, 1),
      5
    );
    const voiceWrittenCount = Math.min(
      Math.max(Number(req.body?.voiceWrittenCount) || 4, 2),
      8
    );

    const parsedLimit = Number(req.body?.questionTimeLimitSeconds);
    const questionTimeLimitSeconds = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(Math.round(parsedLimit), 30), 3600)
      : 3600;

    const requestedResumeId =
      useResume &&
      req.body?.resumeId &&
      mongoose.Types.ObjectId.isValid(String(req.body.resumeId))
        ? String(req.body.resumeId)
        : null;

    const [requestedResume, latestFallbackResume, pastCoding] = await Promise.all([
      requestedResumeId
        ? Resume.findOne({ _id: requestedResumeId, user: req.user._id }).lean()
        : Promise.resolve(null),
      useResume
        ? Resume.findOne({ user: req.user._id }).sort({ updatedAt: -1 }).lean()
        : Promise.resolve(null),
      Interview.find({ user: req.user._id, interviewMode: { $in: ["coding", "assessment"] } })
        .sort({ createdAt: -1 })
        .limit(8)
        .select("responses.questionTitle")
        .lean(),
    ]);

    const latestResume =
      mockMode === "topic"
        ? null
        : requestedResume || latestFallbackResume || null;

    if (mockMode === "resume" && !latestResume) {
      return res.status(400).json({
        message:
          "Please upload a PDF resume before starting a Resume-Based Mock Interview.",
      });
    }
    if (mockMode === "combined" && !latestResume) {
      return res.status(400).json({
        message:
          "Please upload a PDF resume to combine with your selected topics.",
      });
    }

    const resumeSignals = latestResume
      ? extractResumeSignals({
          resumeText: latestResume.extractedText || "",
          resumeSkills: latestResume.skills || [],
          resumeProjects: latestResume.projects || [],
          resumeExperience: latestResume.experience || [],
        })
      : { skills: [], projects: [], experience: [], hasResume: false };

    const effectiveSkillsForAi =
      mockMode === "topic"
        ? selectedTopics
        : mockMode === "combined"
        ? Array.from(new Set([...resumeSignals.skills, ...selectedTopics]))
        : resumeSignals.skills;

    const excludedCodingTitles = [];
    for (const past of pastCoding) {
      for (const r of past.responses || []) {
        if (r?.questionTitle) excludedCodingTitles.push(r.questionTitle);
      }
    }

    let generatedWithAI = false;

    // Generate all 3 stages' questions in parallel where Gemini is available, with curated fallbacks
    const [mcqResult, codingResult, voiceWrittenResult] = await Promise.all([
      (async () => {
        if (hasValidGeminiKey()) {
          try {
            const aiMcqs = await generatePersonalizedMcqQuestions({
              role:
                selectedTopics.length > 0 && mockMode !== "resume"
                  ? `${role} (Focus: ${selectedTopics.join(", ")})`
                  : role,
              difficulty: aiDifficulty,
              totalQuestions: mcqCount,
              resumeText: latestResume?.extractedText || "",
              resumeSkills: effectiveSkillsForAi,
              resumeProjects: resumeSignals.projects,
            });
            generatedWithAI = true;
            return aiMcqs.map((q, idx) => ({
              ...q,
              index: idx,
              sourceType:
                mockMode === "resume"
                  ? "resume"
                  : mockMode === "topic"
                  ? "topic"
                  : idx % 2 === 0
                  ? "resume"
                  : "topic",
            }));
          } catch (err) {
            console.warn("[Assessment Setup] MCQ fallback:", err?.message || err);
          }
        }
        return getMcqQuestionsForSetup({
          role,
          difficulty,
          totalQuestions: mcqCount,
          resumeSkills: mockMode === "topic" ? [] : resumeSignals.skills,
          selectedTopics,
          mockMode,
        });
      })(),
      (async () => {
        let list = [];
        if (hasValidGeminiKey()) {
          try {
            const aiChallenges = await generatePersonalizedCodingQuestions({
              role:
                selectedTopics.length > 0 && mockMode !== "resume"
                  ? `${role} (${selectedTopics.slice(0, 4).join(", ")})`
                  : role,
              difficulty: aiDifficulty,
              language: codingLanguage,
              totalQuestions: codingCount,
              resumeText: latestResume?.extractedText || "",
              resumeSkills: effectiveSkillsForAi,
              resumeProjects: resumeSignals.projects,
              resumeExperience: resumeSignals.experience,
              excludedTitles: excludedCodingTitles,
            });
            list = await Promise.all(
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
            generatedWithAI = true;
          } catch (err) {
            console.warn("[Assessment Setup] Coding fallback:", err?.message || err);
          }
        }
        if (list.length < codingCount) {
          const fallback = getCodingQuestionsForSetup({
            role,
            difficulty,
            language: codingLanguage,
            totalQuestions: codingCount - list.length,
            resumeText: latestResume?.extractedText || "",
            resumeSkills: resumeSignals.skills,
            resumeProjects: resumeSignals.projects,
            resumeExperience: resumeSignals.experience,
            excludedTitles: [
              ...excludedCodingTitles,
              ...list.map((q) => q.title).filter(Boolean),
            ],
          });
          list = [...list, ...fallback];
        }
        return list;
      })(),
      (async () => {
        if (hasValidGeminiKey()) {
          try {
            const aiVw = await generateVoiceWrittenStageQuestions({
              role:
                selectedTopics.length > 0 && mockMode !== "resume"
                  ? `${role} (Focus: ${selectedTopics.join(", ")})`
                  : role,
              difficulty: aiDifficulty,
              totalQuestions: voiceWrittenCount,
              resumeText: latestResume?.extractedText || "",
              resumeSkills: effectiveSkillsForAi,
              resumeProjects: resumeSignals.projects,
            });
            generatedWithAI = true;
            return aiVw.map((q, idx) => ({
              ...q,
              index: idx,
              sourceType:
                mockMode === "resume"
                  ? "resume"
                  : mockMode === "topic"
                  ? "topic"
                  : idx % 2 === 0
                  ? "resume"
                  : "topic",
            }));
          } catch (err) {
            console.warn("[Assessment Setup] Stage 3 fallback:", err?.message || err);
          }
        }
        const techCount = Math.max(1, Math.ceil(voiceWrittenCount / 2));
        const hrCount = Math.max(1, voiceWrittenCount - techCount);
        const techList = getQuestionsForSetup({
          role,
          type: "Technical",
          difficulty: aiDifficulty,
          totalQuestions: techCount,
        }).map((qText, idx) => ({
          question: typeof qText === "string" ? qText : String(qText?.question || ""),
          topic:
            selectedTopics[idx % selectedTopics.length] || role,
          category: "Technical",
          difficulty: aiDifficulty,
          sourceType:
            mockMode === "resume"
              ? "resume"
              : mockMode === "topic"
              ? "topic"
              : idx % 2 === 0
              ? "resume"
              : "topic",
        }));
        const hrList = getQuestionsForSetup({
          role,
          type: "HR",
          difficulty: aiDifficulty,
          totalQuestions: hrCount,
        }).map((qText, idx) => ({
          question: typeof qText === "string" ? qText : String(qText?.question || ""),
          topic: "Behavioral & HR",
          category: "HR",
          difficulty: aiDifficulty,
          sourceType:
            mockMode === "resume"
              ? "resume"
              : mockMode === "topic"
              ? "topic"
              : idx % 2 === 0
              ? "resume"
              : "topic",
        }));

        return [...techList, ...hrList].slice(0, voiceWrittenCount).map((q, idx) => ({
          index: idx,
          question: q.question,
          topic: q.topic || role,
          category: q.category || "Technical",
          difficulty: q.difficulty || difficulty,
        }));
      })(),
    ]);

    // Supersede older incomplete assessments & standalone coding sessions
    await Promise.all([
      AssessmentSession.updateMany(
        {
          user: req.user._id,
          currentStage: { $ne: "completed" },
          exited: false,
        },
        { $set: { exited: true } }
      ),
      CodingSession.updateMany(
        { user: req.user._id, completed: false, exited: false },
        { $set: { exited: true } }
      ),
    ]);

    const codingSessionId = `cs-${crypto.randomUUID()}`;
    const notice =
      mockMode === "resume"
        ? `Resume-Based Mock Interview personalized from your resume (${latestResume.fileName}).`
        : mockMode === "topic"
        ? `Topic-Wise Mock Interview focused on: ${selectedTopics.join(", ")} (${difficulty}).`
        : `Combined Mock Interview using your resume (${latestResume.fileName}) and topics: ${selectedTopics.join(", ")}.`;

    // Create linked CodingSession with clocks unstarted until Stage 1 (MCQ) completes
    const codingSlots = codingResult.map((q, idx) => ({
      questionIndex: idx,
      questionId: String(q.id || ""),
      title: String(q.title || ""),
      difficulty: String(q.difficulty || difficulty),
      topic: String(q.topic || ""),
      question: String(q.question || ""),
      constraints: Array.isArray(q.constraints) ? q.constraints : [],
      examples: Array.isArray(q.examples) ? q.examples : [],
      sampleTestCases: Array.isArray(q.sampleTestCases) ? q.sampleTestCases : [],
      totalTestCasesCount: Number(q.totalTestCasesCount) || 10,
      starterCode: q.starterCode || {},
      resumeBased: Boolean(q.resumeBased),
      matchedSkills: Array.isArray(q.matchedSkills) ? q.matchedSkills : [],
      startedAt: null,
      deadlineAt: null,
      locked: false,
      autoSubmitted: false,
    }));

    await CodingSession.create({
      sessionId: codingSessionId,
      user: req.user._id,
      role,
      difficulty,
      language: codingLanguage,
      questionTimeLimitSeconds,
      overallDeadlineAt: null,
      codingNotice: notice,
      resumeUsed: Boolean(latestResume),
      resumeRef: latestResume?._id || null,
      resumeFileName: latestResume?.fileName || "",
      skillsMatched: resumeSignals.skills,
      projectsMatched: resumeSignals.projects,
      generatedWithAI,
      completed: false,
      exited: true, // Prevent standalone coding session auto-resume while Stage 1 MCQ is still active
      questions: codingSlots,
    });

    const assessmentId = `as-${crypto.randomUUID()}`;
    const setupNow = new Date();
    const initialMcqDeadlines = Array.from(
      { length: mcqResult.length },
      (_, idx) => (idx === 0 ? new Date(setupNow.getTime() + 60 * 1000) : null)
    );
    const initialVwDeadlines = Array.from(
      { length: voiceWrittenResult.length },
      () => null
    );

    const assessment = await AssessmentSession.create({
      assessmentId,
      user: req.user._id,
      role,
      mockMode,
      selectedTopics,
      difficulty,
      codingLanguage,
      questionTimeLimitSeconds,
      resumeUsed: Boolean(latestResume),
      resumeRef: latestResume?._id || null,
      resumeFileName: latestResume?.fileName || "",
      resumeSkills: resumeSignals.skills,
      resumeProjects: resumeSignals.projects,
      codingNotice: notice,
      generatedWithAI,
      currentStage: "mcq",
      exited: false,
      mcq: {
        questions: mcqResult,
        answers: Array(mcqResult.length).fill(-1),
        currentQuestionIndex: 0,
        questionDurationSeconds: 60,
        questionDeadlines: initialMcqDeadlines,
        submitted: false,
        locked: false,
        totalQuestions: mcqResult.length,
        correctCount: 0,
        incorrectCount: 0,
        score: 0,
      },
      coding: {
        codingSessionId,
        startedAt: null,
        overallDeadlineAt: null,
        totalDurationSeconds: 3600,
        submitted: false,
        locked: false,
        totalQuestions: codingSlots.length,
        passedTests: 0,
        failedTests: 0,
        totalTests: 0,
        score: 0,
        questionResults: [],
      },
      voiceWritten: {
        questions: voiceWrittenResult.map((item, idx) => ({
          ...item,
          index: idx,
          answered: false,
          answer: "",
          answerMethod: "",
        })),
        currentQuestionIndex: 0,
        questionDurationSeconds: 120,
        questionDeadlines: initialVwDeadlines,
        submitted: false,
        locked: false,
        totalQuestions: voiceWrittenResult.length,
        answeredCount: 0,
        score: 0,
      },
    });

    return res.status(201).json({
      assessment: serializeAssessmentForClient(assessment, null),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to initialize 3-stage assessment.",
    });
  }
});

// GET /api/assessment/active - Restore ongoing 3-stage assessment across refresh / re-login
router.get("/active", protect, async (req, res) => {
  try {
    const assessment = await AssessmentSession.findOne({
      user: req.user._id,
      currentStage: { $ne: "completed" },
      exited: false,
    }).sort({ updatedAt: -1 });

    if (!assessment) {
      return res.json({ active: false, assessment: null });
    }

    let codingSessionDoc = null;
    if (
      assessment.currentStage === "coding" &&
      assessment.coding?.codingSessionId
    ) {
      codingSessionDoc = await CodingSession.findOne({
        sessionId: assessment.coding.codingSessionId,
        user: req.user._id,
      });
    }

    return res.json({
      active: true,
      assessment: serializeAssessmentForClient(assessment, codingSessionDoc),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to load active assessment.",
    });
  }
});

// GET /api/assessment/:assessmentId - Get owned assessment state
router.get("/:assessmentId", protect, async (req, res) => {
  try {
    const assessment = await AssessmentSession.findOne({
      assessmentId: String(req.params.assessmentId),
      user: req.user._id,
    });
    if (!assessment) {
      return res.status(404).json({ message: "Assessment session not found." });
    }

    let codingSessionDoc = null;
    if (
      assessment.currentStage === "coding" &&
      assessment.coding?.codingSessionId
    ) {
      codingSessionDoc = await CodingSession.findOne({
        sessionId: assessment.coding.codingSessionId,
        user: req.user._id,
      });
    }

    return res.json({
      assessment: serializeAssessmentForClient(assessment, codingSessionDoc),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch assessment state.",
    });
  }
});

// POST /api/assessment/:assessmentId/exit - Exit an active assessment intentionally
router.post("/:assessmentId/exit", protect, async (req, res) => {
  try {
    const assessment = await AssessmentSession.findOne({
      assessmentId: String(req.params.assessmentId),
      user: req.user._id,
    });
    if (assessment && assessment.currentStage !== "completed") {
      assessment.exited = true;
      await assessment.save();

      if (assessment.coding?.codingSessionId) {
        await CodingSession.updateMany(
          { sessionId: assessment.coding.codingSessionId, user: req.user._id },
          { $set: { exited: true } }
        );
      }
    }
    return res.json({ exited: true });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to exit assessment.",
    });
  }
});

// POST /api/assessment/:assessmentId/mcq/draft - Persist selected MCQ answers before final submit
router.post("/:assessmentId/mcq/draft", protect, async (req, res) => {
  try {
    const assessment = await AssessmentSession.findOne({
      assessmentId: String(req.params.assessmentId),
      user: req.user._id,
    });
    if (!assessment) {
      return res.status(404).json({ message: "Assessment session not found." });
    }
    if (assessment.currentStage !== "mcq" || assessment.mcq?.locked) {
      return res
        .status(403)
        .json({ message: "MCQ round is locked and cannot be edited." });
    }

    const incoming = Array.isArray(req.body?.answers) ? req.body.answers : [];
    const total = assessment.mcq.questions.length;
    assessment.mcq.answers = Array.from({ length: total }, (_, idx) => {
      const val = Number(incoming[idx]);
      return Number.isInteger(val) && val >= 0 && val <= 3 ? val : -1;
    });
    await assessment.save();

    return res.json({ saved: true, answers: assessment.mcq.answers });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to save MCQ draft.",
    });
  }
});

// POST /api/assessment/:assessmentId/mcq/question-state - Save MCQ answer & persist 60s deadline per question
router.post("/:assessmentId/mcq/question-state", protect, async (req, res) => {
  try {
    const assessment = await AssessmentSession.findOne({
      assessmentId: String(req.params.assessmentId),
      user: req.user._id,
    });
    if (!assessment) {
      return res.status(404).json({ message: "Assessment session not found." });
    }
    if (assessment.currentStage !== "mcq" || assessment.mcq?.locked) {
      return res
        .status(403)
        .json({ message: "MCQ round is locked and cannot be edited." });
    }

    const total = assessment.mcq.questions.length;
    const durationSec = Number(assessment.mcq.questionDurationSeconds) || 60;
    const incomingAnswers = Array.isArray(req.body?.answers)
      ? req.body.answers
      : null;

    if (incomingAnswers) {
      assessment.mcq.answers = Array.from({ length: total }, (_, idx) => {
        const val = Number(incomingAnswers[idx]);
        return Number.isInteger(val) && val >= 0 && val <= 3 ? val : -1;
      });
    } else if (
      Number.isInteger(Number(req.body?.questionIndex)) &&
      Number(req.body?.questionIndex) >= 0 &&
      Number(req.body?.questionIndex) < total &&
      req.body?.selectedOption !== undefined
    ) {
      const qIdx = Number(req.body.questionIndex);
      const opt = Number(req.body.selectedOption);
      const nextAns = Array.from({ length: total }, (_, idx) => {
        const existing = Number(assessment.mcq.answers?.[idx]);
        return Number.isInteger(existing) ? existing : -1;
      });
      nextAns[qIdx] = Number.isInteger(opt) && opt >= 0 && opt <= 3 ? opt : -1;
      assessment.mcq.answers = nextAns;
    }

    const deadlines = Array.from({ length: total }, (_, idx) =>
      assessment.mcq.questionDeadlines?.[idx]
        ? new Date(assessment.mcq.questionDeadlines[idx])
        : null
    );

    const rawNextIdx = Number(req.body?.nextQuestionIndex);
    if (Number.isInteger(rawNextIdx) && rawNextIdx >= 0 && rawNextIdx < total) {
      assessment.mcq.currentQuestionIndex = rawNextIdx;
      if (!deadlines[rawNextIdx]) {
        deadlines[rawNextIdx] = new Date(Date.now() + durationSec * 1000);
      }
    }

    assessment.mcq.questionDeadlines = deadlines;
    assessment.markModified("mcq.questionDeadlines");
    await assessment.save();

    return res.json({
      saved: true,
      currentQuestionIndex: assessment.mcq.currentQuestionIndex,
      answers: assessment.mcq.answers,
      questionDeadlines: deadlines.map((d) => (d ? d.toISOString() : null)),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to update MCQ question state.",
    });
  }
});

// POST /api/assessment/:assessmentId/mcq/submit - Lock Stage 1 MCQ, score it & unlock Stage 2 Coding
router.post("/:assessmentId/mcq/submit", protect, async (req, res) => {
  try {
    const assessment = await AssessmentSession.findOne({
      assessmentId: String(req.params.assessmentId),
      user: req.user._id,
    });
    if (!assessment) {
      return res.status(404).json({ message: "Assessment session not found." });
    }
    if (assessment.mcq?.locked) {
      return res.status(409).json({
        alreadySubmitted: true,
        message: "MCQ round is already submitted and permanently locked.",
      });
    }
    if (assessment.currentStage !== "mcq") {
      return res.status(403).json({
        message: "Invalid stage transition for MCQ submission.",
      });
    }

    const questions = assessment.mcq.questions || [];
    const incoming = Array.isArray(req.body?.answers)
      ? req.body.answers
      : assessment.mcq.answers || [];

    const finalizedAnswers = questions.map((_, idx) => {
      const val = Number(incoming[idx]);
      return Number.isInteger(val) && val >= 0 && val <= 3 ? val : -1;
    });

    let correctCount = 0;
    for (let i = 0; i < questions.length; i += 1) {
      if (finalizedAnswers[i] === questions[i].correctIndex) {
        correctCount += 1;
      }
    }
    const totalQuestions = questions.length;
    const incorrectCount = Math.max(0, totalQuestions - correctCount);
    const score =
      totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

    assessment.mcq.answers = finalizedAnswers;
    assessment.mcq.submitted = true;
    assessment.mcq.locked = true;
    assessment.mcq.submittedAt = new Date();
    assessment.mcq.totalQuestions = totalQuestions;
    assessment.mcq.correctCount = correctCount;
    assessment.mcq.incorrectCount = incorrectCount;
    assessment.mcq.score = score;

    // Activate Stage 2 Coding Session with ONE shared 60-minute (3600s) deadline for BOTH questions
    let codingSessionDoc = null;
    const codingStartNow = new Date();
    const sharedDurationSec =
      Number(assessment.coding?.totalDurationSeconds) || 3600;
    const sharedDeadlineAt = new Date(
      codingStartNow.getTime() + sharedDurationSec * 1000
    );

    assessment.coding.startedAt = codingStartNow;
    assessment.coding.overallDeadlineAt = sharedDeadlineAt;
    assessment.coding.totalDurationSeconds = sharedDurationSec;

    if (assessment.coding?.codingSessionId) {
      codingSessionDoc = await CodingSession.findOne({
        sessionId: assessment.coding.codingSessionId,
        user: req.user._id,
      });
      if (codingSessionDoc) {
        codingSessionDoc.exited = true; // Restored via AssessmentSession, not standalone CodingSession
        codingSessionDoc.questionTimeLimitSeconds = sharedDurationSec;
        codingSessionDoc.overallDeadlineAt = sharedDeadlineAt;
        for (const slot of codingSessionDoc.questions || []) {
          if (!slot.startedAt) slot.startedAt = codingStartNow;
          slot.deadlineAt = sharedDeadlineAt;
        }
        await codingSessionDoc.save();
      }
    }

    assessment.currentStage = "coding";
    await assessment.save();

    return res.json({
      message: "MCQ Round Submitted Successfully",
      assessment: serializeAssessmentForClient(assessment, codingSessionDoc),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to submit MCQ round.",
    });
  }
});

// POST /api/assessment/:assessmentId/coding/complete-stage - Lock Stage 2 Coding & unlock Stage 3 Written/Voice
router.post(
  "/:assessmentId/coding/complete-stage",
  protect,
  async (req, res) => {
    try {
      const assessment = await AssessmentSession.findOne({
        assessmentId: String(req.params.assessmentId),
        user: req.user._id,
      });
      if (!assessment) {
        return res
          .status(404)
          .json({ message: "Assessment session not found." });
      }
      if (!assessment.mcq?.locked) {
        return res.status(403).json({
          message: "Complete and submit Stage 1 (MCQ Round) first.",
        });
      }
      if (assessment.coding?.locked) {
        return res.status(409).json({
          alreadySubmitted: true,
          message: "Coding round is already completed and locked.",
        });
      }
      if (assessment.currentStage !== "coding") {
        return res.status(403).json({
          message: "Invalid stage transition for Coding round.",
        });
      }

      const codingSessionDoc = await CodingSession.findOne({
        sessionId: assessment.coding.codingSessionId,
        user: req.user._id,
      });
      if (!codingSessionDoc) {
        return res.status(404).json({
          message: "Linked coding session not found.",
        });
      }

      const slots = codingSessionDoc.questions || [];
      const unlockedCount = slots.filter((s) => !s.locked).length;
      if (unlockedCount > 0) {
        return res.status(400).json({
          incompleteCoding: true,
          message: `Submit all ${slots.length} coding questions before advancing to Stage 3.`,
        });
      }

      let passedTests = 0;
      let totalTests = 0;
      let scoreSum = 0;

      const questionResults = slots.map((slot) => {
        const p = Number(slot.passedCount) || 0;
        const t = Number(slot.totalCount) || Number(slot.totalTestCasesCount) || 10;
        const sc = Number(slot.score) || 0;
        passedTests += p;
        totalTests += t;
        scoreSum += sc;
        return {
          questionIndex: slot.questionIndex,
          title: slot.title,
          difficulty: slot.difficulty,
          topic: slot.topic,
          language: slot.language || codingSessionDoc.language,
          submittedCode: slot.submittedCode || "",
          executionStatus: slot.executionStatus || "Submitted",
          compilationError: slot.compilationError || "",
          passedTests: p,
          totalTests: t,
          score: sc,
          autoSubmitted: Boolean(slot.autoSubmitted),
          timeTakenSeconds: Number(slot.timeTakenSeconds) || 0,
        };
      });

      const codingScore =
        slots.length > 0 ? Math.round(scoreSum / slots.length) : 0;

      codingSessionDoc.completed = true;
      await codingSessionDoc.save();

      assessment.coding.submitted = true;
      assessment.coding.locked = true;
      assessment.coding.submittedAt = new Date();
      assessment.coding.totalQuestions = slots.length;
      assessment.coding.passedTests = passedTests;
      assessment.coding.failedTests = Math.max(0, totalTests - passedTests);
      assessment.coding.totalTests = totalTests;
      assessment.coding.score = codingScore;
      assessment.coding.questionResults = questionResults;
      assessment.currentStage = "voice_written";
      const vwTotal = (assessment.voiceWritten?.questions || []).length;
      const vwDurationSec =
        Number(assessment.voiceWritten?.questionDurationSeconds) || 120;
      assessment.voiceWritten.currentQuestionIndex = 0;
      assessment.voiceWritten.questionDurationSeconds = vwDurationSec;
      assessment.voiceWritten.questionDeadlines = Array.from(
        { length: vwTotal },
        (_, idx) => (idx === 0 ? new Date(Date.now() + vwDurationSec * 1000) : null)
      );
      assessment.markModified("voiceWritten.questionDeadlines");
      await assessment.save();

      return res.json({
        message: "Coding Round Completed! Moving to Written & Voice Interview.",
        assessment: serializeAssessmentForClient(assessment, null),
      });
    } catch (error) {
      return res.status(500).json({
        message: error.message || "Failed to complete Coding round.",
      });
    }
  }
);

// POST /api/assessment/:assessmentId/voice-written/question-start - Start 2-min (120s) deadline for a Stage 3 question
router.post(
  "/:assessmentId/voice-written/question-start",
  protect,
  async (req, res) => {
    try {
      const assessment = await AssessmentSession.findOne({
        assessmentId: String(req.params.assessmentId),
        user: req.user._id,
      });
      if (!assessment) {
        return res
          .status(404)
          .json({ message: "Assessment session not found." });
      }
      if (
        assessment.currentStage !== "voice_written" ||
        assessment.voiceWritten?.locked
      ) {
        return res
          .status(403)
          .json({ message: "Written & Voice stage is locked or inactive." });
      }

      const total = (assessment.voiceWritten?.questions || []).length;
      const qIdx = Number(req.body?.questionIndex);
      if (!Number.isInteger(qIdx) || qIdx < 0 || qIdx >= total) {
        return res.status(400).json({ message: "Invalid question index." });
      }

      const durationSec =
        Number(assessment.voiceWritten?.questionDurationSeconds) || 120;
      const deadlines = Array.from({ length: total }, (_, idx) =>
        assessment.voiceWritten.questionDeadlines?.[idx]
          ? new Date(assessment.voiceWritten.questionDeadlines[idx])
          : null
      );

      if (!deadlines[qIdx]) {
        deadlines[qIdx] = new Date(Date.now() + durationSec * 1000);
      }

      assessment.voiceWritten.currentQuestionIndex = qIdx;
      assessment.voiceWritten.questionDeadlines = deadlines;
      assessment.markModified("voiceWritten.questionDeadlines");
      await assessment.save();

      return res.json({
        currentQuestionIndex: qIdx,
        deadlineAt: deadlines[qIdx].toISOString(),
        questionDeadlines: deadlines.map((d) => (d ? d.toISOString() : null)),
      });
    } catch (error) {
      return res.status(500).json({
        message: error.message || "Failed to start question timer.",
      });
    }
  }
);

// POST /api/assessment/:assessmentId/voice-written/answer - Evaluate & lock single Stage 3 answer in MongoDB
router.post(
  "/:assessmentId/voice-written/answer",
  protect,
  async (req, res) => {
    try {
      const {
        questionIndex,
        answer,
        answerMethod = "text",
        autoSubmitted = false,
      } = req.body || {};
      const cleanAnswer = String(answer || "").trim();
      if (!cleanAnswer && !autoSubmitted) {
        return res.status(400).json({
          message: "Please record or type an answer before submitting.",
        });
      }

      const assessment = await AssessmentSession.findOne({
        assessmentId: String(req.params.assessmentId),
        user: req.user._id,
      });
      if (!assessment) {
        return res
          .status(404)
          .json({ message: "Assessment session not found." });
      }
      if (!assessment.mcq?.locked || !assessment.coding?.locked) {
        return res.status(403).json({
          message:
            "Previous stages must be completed before answering Stage 3 questions.",
        });
      }
      if (
        assessment.currentStage !== "voice_written" ||
        assessment.voiceWritten?.locked
      ) {
        return res.status(403).json({
          message: "Written & Voice stage is locked or inactive.",
        });
      }

      const idx = Number(questionIndex);
      const qSlot = (assessment.voiceWritten?.questions || []).find(
        (q) => q.index === idx
      );
      if (!qSlot) {
        return res.status(404).json({ message: "Question not found." });
      }
      if (qSlot.answered) {
        return res.status(409).json({
          alreadySubmitted: true,
          message: "This question has already been submitted.",
        });
      }

      let evalResult;
      if (!cleanAnswer) {
        evalResult = {
          score: 0,
          feedback:
            "Time expired before an answer was provided for this question.",
          relevance: "No response submitted.",
          clarity: "No response submitted.",
          communication: "No response submitted.",
          completeness: "No response submitted.",
          strengths: [],
          improvements: [
            "Aim to provide a structured response within the 2-minute limit.",
          ],
          improvedAnswer: "",
        };
      } else {
        try {
          evalResult = await evaluateSingleWrittenVoiceAnswer({
            role: assessment.role,
            difficulty: qSlot.difficulty || assessment.difficulty,
            category: qSlot.category || "Technical",
            question: qSlot.question,
            answer: cleanAnswer,
          });
        } catch (aiErr) {
          const wordCount = cleanAnswer.split(/\s+/).filter(Boolean).length;
          const fallbackScore = Math.max(
            40,
            Math.min(82, 42 + Math.min(40, Math.round(wordCount * 1.1)))
          );
          evalResult = {
            score: fallbackScore,
            feedback: `Response recorded (${wordCount} words). Live Gemini AI evaluator was temporarily unavailable (${aiErr?.message || "fallback scoring used"}).`,
            relevance:
              wordCount >= 12
                ? "Addresses the core prompt directly."
                : "Short response; expand with role-specific specifics.",
            clarity:
              wordCount >= 20
                ? "Clear explanation structure."
                : "Brief phrasing; break explanation into structured steps.",
            communication:
              answerMethod === "voice"
                ? "Spoken response captured cleanly."
                : answerMethod === "mixed"
                ? "Spoken + edited response captured cleanly."
                : "Written response recorded.",
            completeness:
              wordCount >= 25
                ? "Good coverage of reasoning and implementation details."
                : "Could benefit from concrete examples or trade-off analysis.",
            strengths: [
              wordCount >= 20
                ? "Clear articulation of concepts"
                : "Concise response submitted",
            ],
            improvements: [
              "Include concrete metrics, examples, or architectural trade-offs.",
            ],
            improvedAnswer: "",
          };
        }
      }

      qSlot.answer = cleanAnswer;
      qSlot.answerMethod = ["voice", "text", "mixed"].includes(answerMethod)
        ? answerMethod
        : "text";
      qSlot.answered = true;
      qSlot.answeredAt = new Date();
      qSlot.score = evalResult.score;
      qSlot.feedback = evalResult.feedback;
      qSlot.relevance = evalResult.relevance;
      qSlot.clarity = evalResult.clarity;
      qSlot.communication = evalResult.communication;
      qSlot.completeness = evalResult.completeness;
      qSlot.strengths = evalResult.strengths;
      qSlot.improvements = evalResult.improvements;
      qSlot.improvedAnswer = evalResult.improvedAnswer;

      const answeredList = assessment.voiceWritten.questions.filter(
        (q) => q.answered
      );
      assessment.voiceWritten.answeredCount = answeredList.length;
      assessment.voiceWritten.score =
        answeredList.length > 0
          ? Math.round(
              answeredList.reduce((sum, item) => sum + (Number(item.score) || 0), 0) /
                answeredList.length
            )
          : 0;

      await assessment.save();

      return res.json({
        message: "Answer evaluated and saved.",
        evaluatedQuestion: {
          index: qSlot.index,
          question: qSlot.question,
          topic: qSlot.topic,
          category: qSlot.category,
          answer: qSlot.answer,
          answerMethod: qSlot.answerMethod,
          answered: true,
          score: qSlot.score,
          feedback: qSlot.feedback,
          relevance: qSlot.relevance,
          clarity: qSlot.clarity,
          communication: qSlot.communication,
          completeness: qSlot.completeness,
          strengths: qSlot.strengths,
          improvements: qSlot.improvements,
          improvedAnswer: qSlot.improvedAnswer,
        },
        assessment: serializeAssessmentForClient(assessment, null),
      });
    } catch (error) {
      return res.status(500).json({
        message: error.message || "Failed to evaluate Written & Voice answer.",
      });
    }
  }
);

// POST /api/assessment/:assessmentId/voice-written/finish - Complete Stage 3 & generate Final Assessment Report + Interview History entry
router.post(
  "/:assessmentId/voice-written/finish",
  protect,
  async (req, res) => {
    try {
      const assessment = await AssessmentSession.findOne({
        assessmentId: String(req.params.assessmentId),
        user: req.user._id,
      });
      if (!assessment) {
        return res
          .status(404)
          .json({ message: "Assessment session not found." });
      }
      if (!assessment.mcq?.locked || !assessment.coding?.locked) {
        return res.status(403).json({
          message: "Complete Stage 1 and Stage 2 before finalizing the assessment.",
        });
      }
      if (
        assessment.currentStage === "completed" ||
        assessment.voiceWritten?.locked
      ) {
        return res.status(409).json({
          alreadySubmitted: true,
          message: "This assessment has already been completed.",
        });
      }

      const vwQuestions = assessment.voiceWritten?.questions || [];
      const unansweredCount = vwQuestions.filter((q) => !q.answered).length;
      if (unansweredCount > 0) {
        return res.status(400).json({
          message: `Please answer all ${vwQuestions.length} Stage 3 questions before finishing.`,
        });
      }

      const vwScore =
        vwQuestions.length > 0
          ? Math.round(
              vwQuestions.reduce((sum, q) => sum + (Number(q.score) || 0), 0) /
                vwQuestions.length
            )
          : 0;

      assessment.voiceWritten.answeredCount = vwQuestions.length;
      assessment.voiceWritten.score = vwScore;

      const mcqQuestions = assessment.mcq?.questions || [];
      const mcqAnswers = assessment.mcq?.answers || [];
      const mcqAttemptedCount = mcqQuestions.filter(
        (_, idx) => Number(mcqAnswers[idx]) >= 0
      ).length;
      const mcqUnansweredCount = Math.max(0, mcqQuestions.length - mcqAttemptedCount);
      const mcqIncorrectCount = Math.max(
        0,
        mcqAttemptedCount - (Number(assessment.mcq?.correctCount) || 0)
      );
      const mcqAccuracyPct =
        mcqAttemptedCount > 0
          ? Math.round(
              ((Number(assessment.mcq?.correctCount) || 0) / mcqAttemptedCount) *
                100
            )
          : 0;
      const mcqBreakdown = mcqQuestions.map((q, idx) => {
        const picked = Number(mcqAnswers[idx]);
        const isUnanswered = !(Number.isInteger(picked) && picked >= 0 && picked <= 3);
        const isCorrect = !isUnanswered && picked === q.correctIndex;
        return {
          index: idx + 1,
          questionId: q.questionId,
          topic: q.topic || "Concept",
          question: q.question,
          selectedOption: isUnanswered ? null : q.options?.[picked] || null,
          correctOption: q.options?.[q.correctIndex] || null,
          isCorrect,
          isUnanswered,
          explanation: q.explanation || "",
        };
      });

      const weakMcqTopics = Array.from(
        new Set(
          mcqBreakdown
            .filter((item) => !item.isCorrect)
            .map((item) => item.topic)
            .filter(Boolean)
        )
      ).slice(0, 5);

      const codingResults = assessment.coding?.questionResults || [];
      const codingDurationTotal = codingResults.reduce(
        (sum, c) => sum + (Number(c.timeTakenSeconds) || 0),
        0
      );

      let summaryResult;
      try {
        summaryResult = await generateAssessmentFinalSummary({
          role: assessment.role,
          difficulty: assessment.difficulty,
          mcq: assessment.mcq,
          coding: assessment.coding,
          voiceWritten: assessment.voiceWritten,
        });
      } catch (aiErr) {
        const failedCodingTopics = Array.from(
          new Set(
            codingResults
              .filter((c) => (Number(c.passedTests) || 0) < (Number(c.totalTests) || 0))
              .map((c) => c.topic || c.title)
              .filter(Boolean)
          )
        );
        summaryResult = {
          overallSummary: `Completed all 3 rounds: MCQ (${assessment.mcq.score}%), Coding (${assessment.coding.score}%), and Written & Voice (${vwScore}%). Live Gemini summary was temporarily unavailable.`,
          communicationFeedback:
            vwQuestions.map((q) => q.communication).filter(Boolean).join(" ") ||
            "Reviewed based on clarity and spoken/written completeness.",
          technicalFeedback:
            vwQuestions.map((q) => q.feedback).filter(Boolean)[0] ||
            `Coding test pass rate: ${assessment.coding.passedTests}/${assessment.coding.totalTests}.`,
          strengths: Array.from(
            new Set(vwQuestions.flatMap((q) => q.strengths || []))
          ).slice(0, 5),
          weaknesses: Array.from(
            new Set([
              ...weakMcqTopics.map((t) => `Review ${t} fundamentals`),
              ...vwQuestions.flatMap((q) => q.improvements || []),
            ])
          ).slice(0, 5),
          suggestions: [aiErr?.message || "Continue practicing weak areas."],
          improvementPlan: {
            studyTopics: weakMcqTopics,
            codingConcepts: failedCodingTopics,
            communicationSkills: vwQuestions
              .flatMap((q) => q.improvements || [])
              .slice(0, 4),
            practiceQuestions: mcqBreakdown
              .filter((item) => !item.isCorrect)
              .slice(0, 3)
              .map((item) => item.question),
            learningPriorities: [
              ...(weakMcqTopics.length > 0
                ? [`Strengthen core ${weakMcqTopics[0]} concepts`]
                : []),
              ...(failedCodingTopics.length > 0
                ? [`Re-solve ${failedCodingTopics[0]} focusing on edge cases`]
                : []),
            ],
          },
        };
      }

      // Consistent weighted scoring: MCQ 25%, Coding 45%, Written & Voice 30%
      // Only include stages that actually have a valid numeric score (never silently fabricate 0 or 100)
      const weights = { mcq: 0.25, coding: 0.45, voiceWritten: 0.30 };
      const scoreParts = [
        { key: "mcq", val: Number(assessment.mcq?.score), weight: weights.mcq },
        { key: "coding", val: Number(assessment.coding?.score), weight: weights.coding },
        { key: "voiceWritten", val: Number(vwScore), weight: weights.voiceWritten },
      ].filter((p) => Number.isFinite(p.val));

      const totalWeight = scoreParts.reduce((s, p) => s + p.weight, 0);
      const overallScore =
        totalWeight > 0
          ? Math.round(
              scoreParts.reduce((s, p) => s + p.val * p.weight, 0) / totalWeight
            )
          : 0;
      const mcqScore = Number.isFinite(Number(assessment.mcq?.score))
        ? Number(assessment.mcq.score)
        : 0;
      const codingScore = Number.isFinite(Number(assessment.coding?.score))
        ? Number(assessment.coding.score)
        : 0;
      const performance = getPerformanceLabel(overallScore);

      const vwWrittenCount = vwQuestions.filter(
        (q) => q.answered && q.answerMethod === "text"
      ).length;
      const vwVoiceCount = vwQuestions.filter(
        (q) => q.answered && q.answerMethod === "voice"
      ).length;
      const vwMixedCount = vwQuestions.filter(
        (q) => q.answered && q.answerMethod === "mixed"
      ).length;

      assessment.voiceWritten.submitted = true;
      assessment.voiceWritten.locked = true;
      assessment.voiceWritten.submittedAt = new Date();
      assessment.voiceWritten.communicationFeedback =
        summaryResult.communicationFeedback;
      assessment.voiceWritten.technicalFeedback =
        summaryResult.technicalFeedback;
      assessment.voiceWritten.strengths = summaryResult.strengths;
      assessment.voiceWritten.improvements = summaryResult.weaknesses;

      const totalAllQuestions =
        mcqQuestions.length + codingResults.length + vwQuestions.length;
      const totalAttempted =
        mcqAttemptedCount +
        codingResults.filter((c) => c.submittedCode || c.executionStatus).length +
        vwQuestions.filter((q) => q.answered && String(q.answer || "").trim()).length;
      const totalUnanswered = Math.max(0, totalAllQuestions - totalAttempted);

      const stageReport = {
        assessmentId: assessment.assessmentId,
        completed: true,
        completedAt: new Date(),
        totalDurationSeconds: codingDurationTotal,
        mcq: {
          totalQuestions: mcqQuestions.length,
          attemptedCount: mcqAttemptedCount,
          correctCount: assessment.mcq.correctCount,
          incorrectCount: mcqIncorrectCount,
          unansweredCount: mcqUnansweredCount,
          accuracyPct: mcqAccuracyPct,
          score: mcqScore,
          questionBreakdown: mcqBreakdown,
        },
        coding: {
          totalQuestions: assessment.coding.totalQuestions,
          passedTests: assessment.coding.passedTests,
          failedTests: assessment.coding.failedTests,
          totalTests: assessment.coding.totalTests,
          score: codingScore,
          questionResults: codingResults,
        },
        voiceWritten: {
          totalQuestions: assessment.voiceWritten.totalQuestions,
          answeredCount: assessment.voiceWritten.answeredCount,
          writtenCount: vwWrittenCount,
          voiceCount: vwVoiceCount,
          mixedCount: vwMixedCount,
          score: vwScore,
          communicationFeedback: summaryResult.communicationFeedback,
          technicalFeedback: summaryResult.technicalFeedback,
          strengths: summaryResult.strengths,
          improvements: summaryResult.weaknesses,
          questions: vwQuestions,
        },
        overall: {
          overallScore,
          performance,
          status: "COMPLETED",
          totalQuestions: totalAllQuestions,
          attemptedQuestions: totalAttempted,
          correctAnswers: assessment.mcq.correctCount,
          incorrectAnswers: mcqIncorrectCount,
          unansweredQuestions: totalUnanswered,
          weights: { mcq: 25, coding: 45, voiceWritten: 30 },
          formulaText: `Weighted Score = (MCQ ${mcqScore} × 25%) + (Coding ${codingScore} × 45%) + (Written & Voice ${vwScore} × 30%) = ${overallScore}/100`,
          overallSummary: summaryResult.overallSummary,
          strengths: summaryResult.strengths,
          weaknesses: summaryResult.weaknesses,
          suggestions: summaryResult.suggestions,
          improvementPlan: summaryResult.improvementPlan || {},
        },
      };

      // Build unified responses array for Interview History compatibility
      const historyResponses = [
        ...(assessment.mcq.questions || []).map((q, idx) => {
          const picked = assessment.mcq.answers?.[idx];
          const isRight = picked === q.correctIndex;
          return {
            question: `[Stage 1 MCQ] ${q.question}`,
            questionTitle: q.topic || `MCQ ${idx + 1}`,
            topic: q.topic || "MCQ",
            difficulty: q.difficulty || assessment.difficulty,
            answer:
              picked >= 0 && q.options?.[picked]
                ? q.options[picked]
                : "Unanswered",
            score: isRight ? 100 : 0,
            feedback: q.explanation || (isRight ? "Correct choice." : "Incorrect choice."),
            improvedAnswer: q.options?.[q.correctIndex] || "",
          };
        }),
        ...(assessment.coding.questionResults || []).map((c, idx) => ({
          question: `[Stage 2 Coding] ${c.title || `Problem ${idx + 1}`}`,
          questionTitle: c.title || `Problem ${idx + 1}`,
          topic: c.topic || "Coding",
          difficulty: c.difficulty || assessment.difficulty,
          answer: c.submittedCode || "",
          submittedCode: c.submittedCode || "",
          language: c.language || assessment.codingLanguage,
          executionStatus: c.executionStatus || "Submitted",
          compilationError: c.compilationError || "",
          passedTests: c.passedTests || 0,
          totalTests: c.totalTests || 10,
          score: c.score || 0,
          timeTakenSeconds: c.timeTakenSeconds || 0,
          feedback: `Passed ${c.passedTests || 0}/${c.totalTests || 10} test cases.`,
        })),
        ...vwQuestions.map((vw, idx) => ({
          question: `[Stage 3 ${vw.category}] ${vw.question}`,
          questionTitle: vw.topic || `Prompt ${idx + 1}`,
          topic: vw.topic || vw.category,
          difficulty: vw.difficulty || assessment.difficulty,
          answer: vw.answer || "",
          score: vw.score || 0,
          feedback: vw.feedback || "",
          strengths: vw.strengths || [],
          improvements: vw.improvements || [],
          improvedAnswer: vw.improvedAnswer || "",
        })),
      ];

      const totalQuestionsCount = historyResponses.length;
      const totalCodingDuration = (assessment.coding.questionResults || []).reduce(
        (sum, c) => sum + (Number(c.timeTakenSeconds) || 0),
        0
      );

      const interview = await Interview.create({
        user: req.user._id,
        role: assessment.role,
        type: "3-Stage Assessment",
        difficulty: assessment.difficulty,
        interviewMode: "assessment",
        mockMode: assessment.mockMode || "combined",
        selectedTopics: Array.isArray(assessment.selectedTopics)
          ? assessment.selectedTopics
          : [],
        codingLanguage: assessment.codingLanguage,
        assessmentId: assessment.assessmentId,
        stageReport,
        resumeRef: assessment.resumeRef || null,
        resumeFileName: assessment.resumeFileName || "",
        questionTimeLimitSeconds: assessment.questionTimeLimitSeconds,
        totalDurationSeconds: totalCodingDuration,
        totalQuestions: Math.max(totalQuestionsCount, 1),
        score: overallScore,
        performance,
        responses: historyResponses,
        aiFeedback: {
          overallScore,
          summary: summaryResult.overallSummary,
          strengths: summaryResult.strengths,
          weaknesses: summaryResult.weaknesses,
          suggestions: summaryResult.suggestions,
          generatedAt: new Date(),
        },
        date: new Date(),
      });

      assessment.finalResult = stageReport;
      assessment.currentStage = "completed";
      assessment.completedInterviewId = interview._id;
      await assessment.save();

      const resultsUrl = `${getAppBaseUrl(req)}/dashboard`;
      dispatchEmailInBackground({
        user: req.user,
        emailType: "interview_completion",
        eventKey: `interview_completion:${interview._id}`,
        preferenceKey: "interviewResultEmails",
        to: req.user.email,
        template: buildInterviewCompletionEmail({
          name: req.user.name,
          role: assessment.role,
          difficulty: assessment.difficulty,
          score: overallScore,
          performance,
          totalQuestions: totalAllQuestions,
          interviewMode: "3-Stage Assessment",
          resultsUrl,
        }),
      });
      dispatchEmailInBackground({
        user: req.user,
        emailType: "performance_report",
        eventKey: `performance_report:${interview._id}`,
        preferenceKey: "performanceReportEmails",
        to: req.user.email,
        template: buildPerformanceReportEmail({
          name: req.user.name,
          role: assessment.role,
          overallScore,
          mcqScore,
          codingScore,
          voiceWrittenScore: vwScore,
          strengths: summaryResult.strengths || [],
          suggestions: summaryResult.suggestions || [],
          resultsUrl,
        }),
      });

      return res.status(201).json({
        message: "3-Stage Interview Assessment Completed Successfully!",
        assessment: serializeAssessmentForClient(assessment, null),
        interviewId: interview._id,
      });
    } catch (error) {
      return res.status(500).json({
        message: error.message || "Failed to finalize assessment.",
      });
    }
  }
);

module.exports = router;
