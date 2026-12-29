const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Interview = require("../models/Interview");
const CodingSession = require("../models/CodingSession");
const { protect } = require("../middleware/authMiddleware");
const { getQuestionsForSetup } = require("../data/questionBank");

const {
  generateInterviewFeedback,
} = require("../services/aiService");
const {
  getAppBaseUrl,
  dispatchEmailInBackground,
} = require("../services/emailService");
const {
  buildInterviewCompletionEmail,
  buildPerformanceReportEmail,
} = require("../services/emailTemplates");

// POST /api/interviews/setup - Configure session & return tailored questions
router.post("/setup", protect, async (req, res) => {
  try {
    const role = String(req.body?.role || "Frontend Developer").trim();
    const type = String(req.body?.type || "Technical").trim();
    const difficulty = String(req.body?.difficulty || "Medium").trim();
    const interviewMode =
      req.body?.interviewMode === "voice" ? "voice" : "text";
    const parsedTimeLimit = Number(req.body?.questionTimeLimitSeconds);
    const questionTimeLimitSeconds = Number.isFinite(parsedTimeLimit)
      ? Math.min(Math.max(Math.round(parsedTimeLimit), 30), 600)
      : 120;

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
        interviewMode,
        questionTimeLimitSeconds,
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

// POST /api/interviews - Save completed interview and generate AI feedback
router.post("/", protect, async (req, res) => {
  try {
    const {
      role,
      type,
      difficulty,
      interviewMode,
      codingLanguage,
      codingSessionId,
      resumeRef,
      resumeFileName,
      questionTimeLimitSeconds,
      totalDurationSeconds,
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

    const normalizedMode =
      interviewMode === "voice"
        ? "voice"
        : interviewMode === "coding"
        ? "coding"
        : "text";
    const normalizedTimeLimit = Number.isFinite(Number(questionTimeLimitSeconds))
      ? Math.max(Math.round(Number(questionTimeLimitSeconds)), 0)
      : 120;
    const validResumeRef =
      resumeRef && mongoose.Types.ObjectId.isValid(resumeRef) ? resumeRef : null;

    const numericScore = Math.min(
      Math.max(Number(score) || 0, 0),
      100
    );

    const numericCount = Math.max(
      Number(totalQuestions) || 1,
      1
    );

    let sessionDoc = null;
    if (normalizedMode === "coding" && codingSessionId) {
      sessionDoc = await CodingSession.findOne({
        sessionId: String(codingSessionId),
        user: req.user._id,
      });
    }

    const safeResponses = Array.isArray(responses)
      ? responses.map((item, idx) => {
          const lockedSlot = sessionDoc?.questions?.[idx]?.locked
            ? sessionDoc.questions[idx]
            : null;
          const submittedCode = String(
            lockedSlot?.submittedCode ?? item.submittedCode ?? ""
          );
          const answerText = String(item.answer || submittedCode || "");
          return {
            question: String(item.question || lockedSlot?.question || ""),
            questionTitle: String(item.questionTitle || lockedSlot?.title || ""),
            topic: String(item.topic || lockedSlot?.topic || ""),
            difficulty: String(item.difficulty || lockedSlot?.difficulty || ""),
            answer: answerText,
            language: String(lockedSlot?.language || item.language || ""),
            submittedCode,
            executionStatus: String(
              lockedSlot?.executionStatus || item.executionStatus || ""
            ),
            compilationError: String(
              lockedSlot?.compilationError || item.compilationError || ""
            ),
            passedTests: Number.isFinite(
              Number(lockedSlot ? lockedSlot.passedCount : item.passedTests)
            )
              ? Math.max(
                  0,
                  Math.round(
                    Number(lockedSlot ? lockedSlot.passedCount : item.passedTests)
                  )
                )
              : 0,
            totalTests: Number.isFinite(
              Number(lockedSlot ? lockedSlot.totalCount : item.totalTests)
            )
              ? Math.max(
                  0,
                  Math.round(
                    Number(lockedSlot ? lockedSlot.totalCount : item.totalTests)
                  )
                )
              : 0,
            testResults: Array.isArray(
              lockedSlot?.results?.length ? lockedSlot.results : item.testResults
            )
              ? (lockedSlot?.results?.length
                  ? lockedSlot.results
                  : item.testResults
                ).slice(0, 20)
              : [],
            timeComplexity: String(item.timeComplexity || ""),
            spaceComplexity: String(item.spaceComplexity || ""),
            score: Math.min(
              Math.max(
                Number(lockedSlot ? lockedSlot.score : item.score) || 0,
                0
              ),
              100
            ),
            wordCount:
              Number(item.wordCount) ||
              answerText.trim().split(/\s+/).filter(Boolean).length,
            feedback: String(item.feedback || ""),
            strengths: Array.isArray(item.strengths) ? item.strengths : [],
            improvements: Array.isArray(item.improvements)
              ? item.improvements
              : [],
            improvedAnswer: String(item.improvedAnswer || ""),
            timeTakenSeconds: Number.isFinite(Number(item.timeTakenSeconds))
              ? Math.max(Math.round(Number(item.timeTakenSeconds)), 0)
              : 0,
          };
        })
      : [];

    const summedDuration = safeResponses.reduce(
      (sum, item) => sum + (item.timeTakenSeconds || 0),
      0
    );
    const normalizedTotalDuration = Number.isFinite(Number(totalDurationSeconds))
      ? Math.max(Math.round(Number(totalDurationSeconds)), summedDuration)
      : summedDuration;

    // First save interview so the user's attempt is not lost
    const interview = await Interview.create({
      user: req.user._id,
      role: String(role).trim(),
      type: String(type).trim(),
      difficulty: String(difficulty).trim(),
      interviewMode: normalizedMode,
      codingLanguage: String(codingLanguage || "").trim(),
      resumeRef: validResumeRef,
      resumeFileName: String(resumeFileName || "").trim(),
      questionTimeLimitSeconds: normalizedTimeLimit,
      totalDurationSeconds: normalizedTotalDuration,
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
      responses: safeResponses,
      date: date ? new Date(date) : new Date(),
    });

    if (sessionDoc) {
      sessionDoc.completed = true;
      sessionDoc.completedInterviewId = interview._id;
      await sessionDoc.save();
    }

    // Generate AI feedback after saving the interview
    try {
      const aiResult = await generateInterviewFeedback({
        role: interview.role,
        type: interview.type,
        difficulty: interview.difficulty,
        responses: safeResponses,
      });

      // Preserve authoritative test-case scores for Coding interviews while saving AI feedback & complexities
      const isCodingMode = normalizedMode === "coding";
      const codingResponses = aiResult.responses.map((item, idx) => ({
        ...item,
        score:
          isCodingMode && (safeResponses[idx]?.totalTests || 0) > 0
            ? safeResponses[idx].score
            : item.score,
        questionTitle: safeResponses[idx]?.questionTitle || "",
        topic: safeResponses[idx]?.topic || "",
        difficulty: safeResponses[idx]?.difficulty || "",
        language: safeResponses[idx]?.language || "",
        submittedCode: safeResponses[idx]?.submittedCode || "",
        executionStatus: safeResponses[idx]?.executionStatus || "",
        compilationError: safeResponses[idx]?.compilationError || "",
        passedTests: safeResponses[idx]?.passedTests || 0,
        totalTests: safeResponses[idx]?.totalTests || 0,
        testResults: safeResponses[idx]?.testResults || [],
        timeComplexity:
          item.timeComplexity || safeResponses[idx]?.timeComplexity || "",
        spaceComplexity:
          item.spaceComplexity || safeResponses[idx]?.spaceComplexity || "",
        timeTakenSeconds: safeResponses[idx]?.timeTakenSeconds || 0,
      }));

      const finalOverallScore = isCodingMode
        ? codingResponses.length > 0
          ? Math.round(
              codingResponses.reduce((sum, r) => sum + (Number(r.score) || 0), 0) /
                codingResponses.length
            )
          : numericScore
        : aiResult.overallScore;

      interview.score = finalOverallScore;

      interview.performance =
        finalOverallScore >= 80
          ? "Excellent"
          : finalOverallScore >= 60
          ? "Good"
          : finalOverallScore >= 40
          ? "Average"
          : "Keep Practicing";

      interview.responses = codingResponses;

      interview.aiFeedback = {
        overallScore: finalOverallScore,
        summary: aiResult.summary || "",
        strengths: aiResult.strengths || [],
        weaknesses: aiResult.weaknesses || [],
        suggestions: aiResult.suggestions || [],
        generatedAt: new Date(),
      };

      await interview.save();

      const resultsUrl = `${getAppBaseUrl(req)}/dashboard`;
      dispatchEmailInBackground({
        user: req.user,
        emailType: "interview_completion",
        eventKey: `interview_completion:${interview._id}`,
        preferenceKey: "interviewResultEmails",
        to: req.user.email,
        template: buildInterviewCompletionEmail({
          name: req.user.name,
          role: interview.role,
          difficulty: interview.difficulty,
          score: interview.score,
          performance: interview.performance,
          totalQuestions: interview.totalQuestions,
          interviewMode: interview.interviewMode || "Interview",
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
          role: interview.role,
          overallScore: interview.score,
          codingScore: normalizedMode === "coding" ? interview.score : undefined,
          voiceWrittenScore:
            normalizedMode === "voice" || normalizedMode === "text"
              ? interview.score
              : undefined,
          strengths: aiResult.strengths || [],
          suggestions: aiResult.suggestions || [],
          resultsUrl,
        }),
      });

      return res.status(201).json({
        message: "Interview saved and AI feedback generated successfully",
        interview: {
          id: interview._id,
          role: interview.role,
          type: interview.type,
          difficulty: interview.difficulty,
          interviewMode: interview.interviewMode || "text",
          codingLanguage: interview.codingLanguage || "",
          resumeFileName: interview.resumeFileName || "",
          questionTimeLimitSeconds: interview.questionTimeLimitSeconds ?? 120,
          totalDurationSeconds: interview.totalDurationSeconds ?? 0,
          totalQuestions: interview.totalQuestions,
          score: interview.score,
          performance: interview.performance,
          responses: interview.responses,
          aiFeedback: interview.aiFeedback,
          date: interview.date,
          createdAt: interview.createdAt,
        },
      });
    } catch (aiError) {
      console.error("AI Feedback Error:", aiError.message);

      dispatchEmailInBackground({
        user: req.user,
        emailType: "interview_completion",
        eventKey: `interview_completion:${interview._id}`,
        preferenceKey: "interviewResultEmails",
        to: req.user.email,
        template: buildInterviewCompletionEmail({
          name: req.user.name,
          role: interview.role,
          difficulty: interview.difficulty,
          score: interview.score,
          performance: interview.performance,
          totalQuestions: interview.totalQuestions,
          interviewMode: interview.interviewMode || "Interview",
          resultsUrl: `${getAppBaseUrl(req)}/dashboard`,
        }),
      });

      return res.status(201).json({
        message: "Interview saved successfully, but AI feedback could not be generated",
        aiFeedbackAvailable: false,
        aiFeedbackError: aiError.message,
        interview: {
          id: interview._id,
          role: interview.role,
          type: interview.type,
          difficulty: interview.difficulty,
          interviewMode: interview.interviewMode || "text",
          questionTimeLimitSeconds: interview.questionTimeLimitSeconds ?? 120,
          totalDurationSeconds: interview.totalDurationSeconds ?? 0,
          totalQuestions: interview.totalQuestions,
          score: interview.score,
          performance: interview.performance,
          responses: interview.responses,
          aiFeedback: null,
          date: interview.date,
          createdAt: interview.createdAt,
        },
      });
    }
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
        ? interviews.reduce(
            (sum, item) => sum + Number(item.score || 0),
            0
          ) / totalInterviews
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
      interviewMode: item.interviewMode || "text",
      codingLanguage: item.codingLanguage || "",
      assessmentId: item.assessmentId || "",
      stageReport: item.stageReport || null,
      resumeFileName: item.resumeFileName || "",
      questionTimeLimitSeconds: item.questionTimeLimitSeconds ?? 120,
      totalDurationSeconds: item.totalDurationSeconds ?? 0,
      totalQuestions: item.totalQuestions,
      score: item.score,
      performance: item.performance,
      responses: item.responses || [],
      aiFeedback: item.aiFeedback || null,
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
            ? Number(
                Math.max(0.2, (totalQuestionsAnswered * 4) / 60).toFixed(1)
              )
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
        interviewMode: item.interviewMode || "text",
        codingLanguage: item.codingLanguage || "",
        assessmentId: item.assessmentId || "",
        stageReport: item.stageReport || null,
        resumeFileName: item.resumeFileName || "",
        questionTimeLimitSeconds: item.questionTimeLimitSeconds ?? 120,
        totalDurationSeconds: item.totalDurationSeconds ?? 0,
        totalQuestions: item.totalQuestions,
        score: item.score,
        performance: item.performance,
        responses: item.responses || [],
        aiFeedback: item.aiFeedback || null,
        date: item.date || item.createdAt,
      })),
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch interview history",
    });
  }
});

// GET /api/interviews/:id - Get a single user-owned interview record
router.get("/:id", protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid interview ID" });
    }

    const interview = await Interview.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).lean();

    if (!interview) {
      return res.status(404).json({ message: "Interview record not found" });
    }

    return res.json({
      interview: {
        id: interview._id,
        role: interview.role,
        type: interview.type,
        difficulty: interview.difficulty,
        interviewMode: interview.interviewMode || "text",
        codingLanguage: interview.codingLanguage || "",
        assessmentId: interview.assessmentId || "",
        stageReport: interview.stageReport || null,
        resumeFileName: interview.resumeFileName || "",
        questionTimeLimitSeconds: interview.questionTimeLimitSeconds ?? 120,
        totalDurationSeconds: interview.totalDurationSeconds ?? 0,
        totalQuestions: interview.totalQuestions,
        score: interview.score,
        performance: interview.performance,
        responses: interview.responses || [],
        aiFeedback: interview.aiFeedback || null,
        date: interview.date || interview.createdAt,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch interview details",
    });
  }
});

// DELETE /api/interviews/:id - Delete a user-owned interview record
router.delete("/:id", protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid interview ID" });
    }

    const deleted = await Interview.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({
        message: "Interview record not found",
      });
    }

    return res.json({
      message: "Interview deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to delete interview",
    });
  }
});

module.exports = router;