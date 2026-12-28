import { useCallback, useEffect, useState } from "react";
import InterviewPage from "../pages/InterviewPage";
import StageProgressBar from "./StageProgressBar";
import McqStage from "./McqStage";
import VoiceWrittenStage from "./VoiceWrittenStage";
import AssessmentFinalResult from "./AssessmentFinalResult";
import {
  completeCodingStageApi,
  exitAssessmentApi,
  finishAssessmentApi,
  getAssessmentByIdApi,
  saveMcqDraftApi,
  saveMcqQuestionStateApi,
  startVoiceWrittenQuestionApi,
  submitMcqStageApi,
  submitVoiceWrittenAnswerApi,
} from "../utils/api";
import { stopSpeaking } from "../utils/speech";

export default function AssessmentFlow({
  initialAssessment,
  onBack,
  onDashboard,
  onAuthExpired,
}) {
  const [assessment, setAssessment] = useState(initialAssessment);
  const [mcqSubmitting, setMcqSubmitting] = useState(false);
  const [mcqError, setMcqError] = useState("");
  const [stageError, setStageError] = useState("");

  const assessmentId = assessment?.assessmentId || "";
  const activeStage = assessment?.currentStage || "";
  const hasCodingSessionQuestions = Boolean(
    assessment?.coding?.session?.questionList?.length
  );

  // If coding stage is active without hydrated coding session, fetch full state from backend
  useEffect(() => {
    if (
      assessmentId &&
      activeStage === "coding" &&
      !hasCodingSessionQuestions
    ) {
      getAssessmentByIdApi(assessmentId)
        .then((res) => {
          if (res?.assessment) {
            setAssessment(res.assessment);
          }
        })
        .catch((err) => {
          if (err.status === 401 && onAuthExpired) {
            onAuthExpired();
          }
        });
    }
  }, [assessmentId, activeStage, hasCodingSessionQuestions, onAuthExpired]);

  const handleExitTest = useCallback(async () => {
    stopSpeaking();
    if (assessmentId && activeStage !== "completed") {
      try {
        await exitAssessmentApi(assessmentId);
      } catch {
        // Non-fatal
      }
    }
    onBack?.();
  }, [activeStage, assessmentId, onBack]);

  const handleSaveMcqDraft = useCallback(
    async (answers) => {
      if (!assessmentId) return;
      try {
        await saveMcqDraftApi(assessmentId, answers);
      } catch (err) {
        if (err.status === 401 && onAuthExpired) {
          onAuthExpired();
        }
      }
    },
    [assessmentId, onAuthExpired]
  );

  const handleSubmitMcq = useCallback(
    async (answers) => {
      if (!assessmentId) return;
      setMcqSubmitting(true);
      setMcqError("");
      try {
        const res = await submitMcqStageApi(assessmentId, answers);
        if (res?.assessment) {
          setAssessment(res.assessment);
        }
      } catch (err) {
        if (err.status === 401 && onAuthExpired) {
          onAuthExpired();
          return;
        }
        setMcqError(err.message || "Failed to submit MCQ answers.");
      } finally {
        setMcqSubmitting(false);
      }
    },
    [assessmentId, onAuthExpired]
  );

  const handleCompleteCodingStage = useCallback(async () => {
    if (!assessmentId) return;
    setStageError("");
    try {
      const res = await completeCodingStageApi(assessmentId);
      if (res?.assessment) {
        setAssessment(res.assessment);
      }
    } catch (err) {
      if (err.status === 401 && onAuthExpired) {
        onAuthExpired();
        return;
      }
      setStageError(err.message || "Failed to complete coding round.");
      throw err;
    }
  }, [assessmentId, onAuthExpired]);

  const handleSaveMcqQuestionState = useCallback(
    async (payload) => {
      if (!assessmentId) return null;
      try {
        return await saveMcqQuestionStateApi(assessmentId, payload);
      } catch (err) {
        if (err.status === 401 && onAuthExpired) {
          onAuthExpired();
        }
        return null;
      }
    },
    [assessmentId, onAuthExpired]
  );

  const handleStartVoiceQuestion = useCallback(
    async (questionIndex) => {
      if (!assessmentId) return null;
      try {
        return await startVoiceWrittenQuestionApi(assessmentId, questionIndex);
      } catch (err) {
        if (err.status === 401 && onAuthExpired) {
          onAuthExpired();
        }
        return null;
      }
    },
    [assessmentId, onAuthExpired]
  );

  const handleSubmitVoiceWrittenAnswer = useCallback(
    async ({ questionIndex, answer, answerMethod, autoSubmitted = false }) => {
      if (!assessmentId) return null;
      const res = await submitVoiceWrittenAnswerApi(assessmentId, {
        questionIndex,
        answer,
        answerMethod,
        autoSubmitted,
      });
      if (res?.assessment) {
        setAssessment(res.assessment);
      }
      return res;
    },
    [assessmentId]
  );

  const handleFinishVoiceWrittenStage = useCallback(async () => {
    if (!assessmentId) return null;
    try {
      const res = await finishAssessmentApi(assessmentId);
      if (res?.assessment) {
        setAssessment(res.assessment);
      }
      return res;
    } catch (err) {
      if (err.status === 401 && onAuthExpired) {
        onAuthExpired();
        return null;
      }
      throw err;
    }
  }, [assessmentId, onAuthExpired]);

  if (!assessment) {
    return null;
  }

  // Stage 1: MCQ Round (active until submitted & locked)
  if (assessment.currentStage === "mcq" || !assessment.mcq?.locked) {
    return (
      <McqStage
        assessment={assessment}
        submitting={mcqSubmitting}
        error={mcqError}
        onSaveDraft={handleSaveMcqDraft}
        onSaveQuestionState={handleSaveMcqQuestionState}
        onSubmitMcq={handleSubmitMcq}
        onExitTest={handleExitTest}
      />
    );
  }

  // Stage 2: Coding Round (active after MCQ lock until coding is completed & locked)
  if (
    assessment.currentStage === "coding" ||
    !assessment.coding?.locked
  ) {
    const codingSession = assessment.coding?.session || {};
    const codingDetails = {
      ...(codingSession.config || {}),
      role: codingSession.config?.role || assessment.role,
      type: "Coding",
      difficulty: codingSession.config?.difficulty || assessment.difficulty,
      interviewMode: "coding",
      codingLanguage:
        codingSession.config?.codingLanguage || assessment.codingLanguage,
      questionTimeLimitSeconds:
        codingSession.config?.questionTimeLimitSeconds ||
        assessment.coding?.totalDurationSeconds ||
        3600,
      overallDeadlineAt:
        codingSession.config?.overallDeadlineAt ||
        assessment.coding?.overallDeadlineAt ||
        null,
      codingSessionId:
        codingSession.codingSessionId || assessment.coding?.codingSessionId,
      questionList: codingSession.questionList || [],
      questionStates: codingSession.questionStates || [],
      initialQuestionIndex: codingSession.initialQuestionIndex ?? 0,
      resumePersonalization:
        codingSession.resumePersonalization ||
        assessment.resumePersonalization ||
        null,
      codingNotice: codingSession.notice || assessment.notice || "",
      source: assessment.resumePersonalization?.resumeUsed
        ? "resume"
        : "standard",
      stageHeaderNode: (
        <div className="coding-stage-bar-wrap">
          <StageProgressBar
            currentStage="coding"
            mcqLocked={Boolean(assessment.mcq?.locked)}
            codingLocked={Boolean(assessment.coding?.locked)}
            voiceLocked={Boolean(assessment.voiceWritten?.locked)}
          />
          {stageError && (
            <div className="interview-error-banner" role="alert">
              <span>{stageError}</span>
            </div>
          )}
        </div>
      ),
      onCompleteCodingStage: handleCompleteCodingStage,
    };

    return (
      <InterviewPage
        key={codingDetails.codingSessionId || "assessment-coding-stage"}
        details={codingDetails}
        onBack={handleExitTest}
        onDashboard={onDashboard}
        onAuthExpired={onAuthExpired}
      />
    );
  }

  // Stage 3: Written and Voice Interview Round
  if (
    assessment.currentStage === "voice_written" ||
    !assessment.voiceWritten?.locked
  ) {
    return (
      <VoiceWrittenStage
        assessment={assessment}
        onStartQuestion={handleStartVoiceQuestion}
        onSubmitAnswer={handleSubmitVoiceWrittenAnswer}
        onFinishStage={handleFinishVoiceWrittenStage}
        onExitTest={handleExitTest}
      />
    );
  }

  // Final Result Dashboard
  return (
    <AssessmentFinalResult
      assessment={assessment}
      onBackToSetup={onBack}
      onViewDashboard={onDashboard}
    />
  );
}
