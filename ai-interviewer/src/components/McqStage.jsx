import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Flag,
  Loader2,
  Send,
} from "lucide-react";
import StageProgressBar from "./StageProgressBar";
import "./AssessmentStageWorkspace.css";

const OPTION_LETTERS = ["A", "B", "C", "D"];
const DEFAULT_MCQ_SECONDS = 60;

function formatTimer(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export default function McqStage({
  assessment,
  submitting = false,
  error = "",
  onSaveDraft,
  onSaveQuestionState,
  onSubmitMcq,
  onExitTest,
}) {
  const questions = Array.isArray(assessment?.mcq?.questions)
    ? assessment.mcq.questions
    : [];
  const total = questions.length;
  const durationSeconds =
    Number(assessment?.mcq?.questionDurationSeconds) || DEFAULT_MCQ_SECONDS;

  const [currentIdx, setCurrentIdx] = useState(() => {
    const savedIdx = Number(assessment?.mcq?.currentQuestionIndex) || 0;
    return savedIdx >= 0 && savedIdx < total ? savedIdx : 0;
  });

  const [answers, setAnswers] = useState(() => {
    const saved = Array.isArray(assessment?.mcq?.answers)
      ? assessment.mcq.answers
      : [];
    return Array.from({ length: total }, (_, idx) => {
      const v = Number(saved[idx]);
      return Number.isInteger(v) && v >= 0 && v <= 3 ? v : -1;
    });
  });

  // Timestamp-based deadlines per question (never reset on re-render or refresh)
  const [deadlines, setDeadlines] = useState(() => {
    const serverDeadlines = Array.isArray(assessment?.mcq?.questionDeadlines)
      ? assessment.mcq.questionDeadlines
      : [];
    return Array.from({ length: total }, (_, idx) => {
      if (serverDeadlines[idx]) {
        const parsed = new Date(serverDeadlines[idx]).getTime();
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
      }
      return idx === (Number(assessment?.mcq?.currentQuestionIndex) || 0)
        ? Date.now() + durationSeconds * 1000
        : null;
    });
  });

  const [remainingSeconds, setRemainingSeconds] = useState(durationSeconds);
  const [showUnansweredReview, setShowUnansweredReview] = useState(false);
  const [localError, setLocalError] = useState("");
  const [statusNotice, setStatusNotice] = useState("");

  const answersRef = useRef(answers);
  const currentIdxRef = useRef(currentIdx);
  const deadlinesRef = useRef(deadlines);
  const submittingRef = useRef(false);
  const expiredForIdxRef = useRef(-1);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    currentIdxRef.current = currentIdx;
  }, [currentIdx]);

  useEffect(() => {
    deadlinesRef.current = deadlines;
  }, [deadlines]);

  const ensureDeadlineForIndex = useCallback(
    (idx) => {
      const existing = deadlinesRef.current[idx];
      if (existing && Number.isFinite(existing)) return existing;
      const freshDeadline = Date.now() + durationSeconds * 1000;
      const nextDeadlines = [...deadlinesRef.current];
      nextDeadlines[idx] = freshDeadline;
      deadlinesRef.current = nextDeadlines;
      setDeadlines(nextDeadlines);
      return freshDeadline;
    },
    [durationSeconds]
  );

  const handleFinalSubmit = useCallback(
    (overrideAnswers = null, { autoTriggered = false } = {}) => {
      if (submitting || submittingRef.current || assessment?.mcq?.locked) return;
      const finalAnswers = overrideAnswers || answersRef.current;
      submittingRef.current = true;
      setLocalError("");
      setStatusNotice(
        autoTriggered
          ? "Time expired on the final MCQ. Submitting your answers and opening the Coding Round..."
          : "MCQ Round completed! Opening Coding Interview..."
      );
      Promise.resolve(onSubmitMcq?.(finalAnswers)).finally(() => {
        submittingRef.current = false;
      });
    },
    [assessment?.mcq?.locked, onSubmitMcq, submitting]
  );

  const advanceToQuestion = useCallback(
    (nextIdx, { autoTriggered = false } = {}) => {
      if (submitting || submittingRef.current || assessment?.mcq?.locked) return;
      const prevIdx = currentIdxRef.current;
      const currentAnswers = answersRef.current;

      if (nextIdx >= total) {
        handleFinalSubmit(currentAnswers, { autoTriggered });
        return;
      }

      const clampedNext = Math.max(0, Math.min(total - 1, nextIdx));
      const nextDeadline = ensureDeadlineForIndex(clampedNext);

      // Persist selected answer and new question's deadline to MongoDB
      const payload = {
        answers: currentAnswers,
        questionIndex: prevIdx,
        selectedOption: currentAnswers[prevIdx],
        nextQuestionIndex: clampedNext,
      };
      Promise.resolve(onSaveQuestionState?.(payload)).then((res) => {
        if (res?.questionDeadlines?.[clampedNext]) {
          const serverMs = new Date(res.questionDeadlines[clampedNext]).getTime();
          if (Number.isFinite(serverMs) && serverMs > 0) {
            setDeadlines((prev) => {
              const updated = [...prev];
              updated[clampedNext] = serverMs;
              deadlinesRef.current = updated;
              return updated;
            });
          }
        }
      });

      setCurrentIdx(clampedNext);
      setRemainingSeconds(
        Math.max(0, Math.ceil((nextDeadline - Date.now()) / 1000))
      );
      setLocalError("");
      setStatusNotice(
        autoTriggered
          ? `Time expired on Question ${prevIdx + 1}. Moving to Question ${
              clampedNext + 1
            }.`
          : ""
      );
    },
    [
      assessment?.mcq?.locked,
      ensureDeadlineForIndex,
      handleFinalSubmit,
      onSaveQuestionState,
      submitting,
      total,
    ]
  );

  // Accurate timestamp countdown per question (immune to React re-renders)
  useEffect(() => {
    if (submitting || assessment?.mcq?.locked || total === 0) return undefined;
    const activeDeadline = ensureDeadlineForIndex(currentIdx);

    const tick = () => {
      const secsLeft = Math.max(
        0,
        Math.ceil((activeDeadline - Date.now()) / 1000)
      );
      setRemainingSeconds(secsLeft);

      if (secsLeft <= 0 && expiredForIdxRef.current !== currentIdx) {
        expiredForIdxRef.current = currentIdx;
        if (currentIdx < total - 1) {
          advanceToQuestion(currentIdx + 1, { autoTriggered: true });
        } else {
          handleFinalSubmit(answersRef.current, { autoTriggered: true });
        }
      }
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [
    advanceToQuestion,
    assessment?.mcq?.locked,
    currentIdx,
    ensureDeadlineForIndex,
    handleFinalSubmit,
    submitting,
    total,
  ]);

  const currentQ = questions[currentIdx] || null;
  const answeredCount = answers.filter((v) => v >= 0).length;
  const unansweredIndices = answers
    .map((v, idx) => (v < 0 ? idx : -1))
    .filter((idx) => idx !== -1);
  const progressPct = total > 0 ? ((currentIdx + 1) / total) * 100 : 0;
  const isWarning = remainingSeconds <= 15;

  const handleSelectOption = (optionIdx) => {
    if (submitting || assessment?.mcq?.locked) return;
    if (localError) setLocalError("");
    const next = answers.map((val, idx) =>
      idx === currentIdx ? optionIdx : val
    );
    setAnswers(next);
    answersRef.current = next;
    onSaveDraft?.(next);
  };

  const handleSaveAndNext = () => {
    if (submitting || assessment?.mcq?.locked) return;
    if (currentIdx < total - 1) {
      advanceToQuestion(currentIdx + 1, { autoTriggered: false });
    } else {
      handleFinalSubmit(answers, { autoTriggered: false });
    }
  };

  const handleConfirmEndInterview = () => {
    if (
      window.confirm(
        "Are you sure you want to end the interview? Unsaved progress may be lost."
      )
    ) {
      onExitTest?.();
    }
  };

  const handleManualSubmitClick = () => {
    if (submitting || assessment?.mcq?.locked) return;
    if (unansweredIndices.length > 0 && !showUnansweredReview) {
      setShowUnansweredReview(true);
      setLocalError(
        `You still have ${unansweredIndices.length} unanswered question(s). Review them below or click Submit MCQ again to proceed.`
      );
      return;
    }
    handleFinalSubmit(answers, { autoTriggered: false });
  };

  return (
    <div className="assessment-page">
      <div className="assessment-shell">
        <header className="assessment-topbar">
          <div className="assessment-topbar-left">
            <div className="assessment-brand">
              <Brain size={20} />
              <span>InterviewAI</span>
            </div>
            <button
              type="button"
              className="assessment-exit-btn"
              disabled={submitting}
              onClick={handleConfirmEndInterview}
            >
              <ArrowLeft size={15} />
              <span>End Interview</span>
            </button>
          </div>

          <StageProgressBar
            currentStage="mcq"
            mcqLocked={assessment?.mcq?.locked}
            codingLocked={assessment?.coding?.locked}
            voiceLocked={assessment?.voiceWritten?.locked}
          />

          <div className="assessment-topbar-right">
            <span
              className={`assessment-meta-pill ${
                isWarning ? "is-timer-warning" : ""
              }`}
              role="timer"
              aria-live="off"
              title="Time remaining for current MCQ question"
            >
              <Clock size={14} />
              <strong style={{ marginLeft: 5 }}>
                {formatTimer(remainingSeconds)}
              </strong>
            </span>
          </div>
        </header>

        {assessment?.notice && (
          <div className="assessment-notice-banner" role="status">
            <FileText size={16} />
            <span>{assessment.notice}</span>
          </div>
        )}

        {statusNotice && (
          <div className="assessment-notice-banner" role="status">
            <Clock size={16} />
            <span>{statusNotice}</span>
          </div>
        )}

        <div className="mcq-layout-grid">
          {/* Left: Question Navigator & Review Unanswered */}
          <aside
            className="assessment-card mcq-sidebar"
            aria-label="MCQ Question Navigator"
          >
            <div className="mcq-sidebar-head">
              <strong>Stage 1: MCQ Round</strong>
              <span>
                {answeredCount}/{total} Answered
              </span>
            </div>

            <div className="mcq-palette-grid">
              {questions.map((q, idx) => {
                const isAnswered = answers[idx] >= 0;
                const isCurrent = idx === currentIdx;
                return (
                  <button
                    key={q.questionId || idx}
                    type="button"
                    className={`mcq-palette-btn ${
                      isAnswered ? "answered" : "unanswered"
                    } ${isCurrent ? "current" : ""}`}
                    onClick={() => advanceToQuestion(idx)}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="mcq-palette-legend">
              <span>
                <i className="dot answered" /> Answered ({answeredCount})
              </span>
              <span>
                <i className="dot unanswered" /> Unanswered (
                {unansweredIndices.length})
              </span>
            </div>

            <button
              type="button"
              className="mcq-review-btn"
              onClick={() => setShowUnansweredReview((prev) => !prev)}
            >
              <Eye size={14} />
              <span>
                {showUnansweredReview
                  ? "Hide Unanswered Review"
                  : `Review Unanswered (${unansweredIndices.length})`}
              </span>
            </button>

            {showUnansweredReview && (
              <div className="mcq-unanswered-panel">
                {unansweredIndices.length === 0 ? (
                  <p className="mcq-all-answered">
                    <CheckCircle2 size={14} />
                    All questions answered! Ready to submit.
                  </p>
                ) : (
                  <div className="mcq-unanswered-chips">
                    {unansweredIndices.map((idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => advanceToQuestion(idx)}
                      >
                        Jump to Q{idx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </aside>

          {/* Main Active MCQ Card */}
          <main className="assessment-card mcq-main-card">
            <div className="stage-progress-header">
              <div className="stage-progress-meta">
                <span>
                  Question {currentIdx + 1}/{total}
                </span>
                <span>
                  {formatTimer(remainingSeconds)} left •{" "}
                  {Math.round(progressPct)}%
                </span>
              </div>
              <div className="stage-progress-track">
                <div
                  className="stage-progress-fill"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {currentQ && (
              <>
                <div className="mcq-question-meta">
                  <span className="stage-chip-topic">
                    {currentQ.topic || "Technical Concept"}
                  </span>
                  <span className="stage-chip-diff">
                    {currentQ.difficulty || assessment?.difficulty}
                  </span>
                  {currentQ.sourceType && (
                    <span className="stage-chip-topic">
                      {currentQ.sourceType === "resume"
                        ? "Resume-Based"
                        : "Topic-Based"}
                    </span>
                  )}
                  <span className="stage-chip-diff">1 min timer</span>
                </div>

                <h2 className="mcq-question-title">{currentQ.question}</h2>

                <div className="mcq-options-list" role="radiogroup">
                  {(currentQ.options || []).map((optText, optIdx) => {
                    const isSelected = answers[currentIdx] === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={submitting}
                        className={`mcq-option-btn ${
                          isSelected ? "selected" : ""
                        }`}
                        onClick={() => handleSelectOption(optIdx)}
                      >
                        <span className="mcq-option-letter">
                          {OPTION_LETTERS[optIdx] || optIdx + 1}
                        </span>
                        <span className="mcq-option-text">{optText}</span>
                        {isSelected && (
                          <CheckCircle2
                            size={17}
                            className="mcq-option-check"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {(localError || error) && (
              <div className="assessment-error-banner" role="alert">
                <AlertCircle size={16} />
                <span>{localError || error}</span>
              </div>
            )}

            <div className="mcq-actions-footer">
              <div className="mcq-nav-group">
                <button
                  type="button"
                  className="stage-secondary-btn"
                  disabled={currentIdx === 0 || submitting}
                  onClick={() => advanceToQuestion(currentIdx - 1)}
                >
                  <ArrowLeft size={16} />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  className="stage-primary-btn"
                  disabled={submitting}
                  onClick={handleSaveAndNext}
                >
                  <span>
                    {currentIdx < total - 1
                      ? "Save & Next"
                      : "Save & Finish MCQ"}
                  </span>
                  <ArrowRight size={16} />
                </button>
              </div>

              <button
                type="button"
                className="stage-secondary-btn"
                disabled={submitting}
                onClick={handleManualSubmitClick}
              >
                {submitting ? (
                  <Loader2 size={16} className="assessment-spin" />
                ) : (
                  <Send size={16} />
                )}
                <span>
                  {submitting
                    ? "Opening Coding Round..."
                    : "Submit MCQ & Proceed"}
                </span>
                <Flag size={14} />
              </button>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
