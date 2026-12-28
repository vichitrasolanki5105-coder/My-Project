import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  Eye,
  FileText,
  Flag,
  Loader2,
  Send,
} from "lucide-react";
import StageProgressBar from "./StageProgressBar";
import "./AssessmentStageWorkspace.css";

const OPTION_LETTERS = ["A", "B", "C", "D"];

export default function McqStage({
  assessment,
  submitting = false,
  error = "",
  onSaveDraft,
  onSubmitMcq,
  onExitTest,
}) {
  const questions = Array.isArray(assessment?.mcq?.questions)
    ? assessment.mcq.questions
    : [];
  const total = questions.length;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState(() => {
    const saved = Array.isArray(assessment?.mcq?.answers)
      ? assessment.mcq.answers
      : [];
    return Array.from({ length: total }, (_, idx) => {
      const v = Number(saved[idx]);
      return Number.isInteger(v) && v >= 0 && v <= 3 ? v : -1;
    });
  });
  const [showUnansweredReview, setShowUnansweredReview] = useState(false);
  const [localError, setLocalError] = useState("");

  const currentQ = questions[currentIdx] || null;
  const answeredCount = answers.filter((v) => v >= 0).length;
  const unansweredIndices = answers
    .map((v, idx) => (v < 0 ? idx : -1))
    .filter((idx) => idx !== -1);
  const progressPct = total > 0 ? ((currentIdx + 1) / total) * 100 : 0;

  const handleSelectOption = (optionIdx) => {
    if (submitting || assessment?.mcq?.locked) return;
    if (localError) setLocalError("");
    const next = answers.map((val, idx) =>
      idx === currentIdx ? optionIdx : val
    );
    setAnswers(next);
    onSaveDraft?.(next);
  };

  const handleFinalSubmit = () => {
    if (submitting || assessment?.mcq?.locked) return;
    if (unansweredIndices.length > 0 && !showUnansweredReview) {
      setShowUnansweredReview(true);
      setLocalError(
        `You still have ${unansweredIndices.length} unanswered question(s). Review them below or click Submit MCQ again to proceed.`
      );
      return;
    }
    setLocalError("");
    onSubmitMcq?.(answers);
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
              onClick={onExitTest}
            >
              <ArrowLeft size={15} />
              <span>Exit Test</span>
            </button>
          </div>

          <StageProgressBar
            currentStage="mcq"
            mcqLocked={assessment?.mcq?.locked}
            codingLocked={assessment?.coding?.locked}
            voiceLocked={assessment?.voiceWritten?.locked}
          />

          <div className="assessment-topbar-right">
            <span className="assessment-meta-pill">
              {assessment?.role} • {assessment?.difficulty}
            </span>
          </div>
        </header>

        {assessment?.notice && (
          <div className="assessment-notice-banner" role="status">
            <FileText size={16} />
            <span>{assessment.notice}</span>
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
                    onClick={() => setCurrentIdx(idx)}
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
                        onClick={() => setCurrentIdx(idx)}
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
                  Question {currentIdx + 1} of {total}
                </span>
                <span>{Math.round(progressPct)}%</span>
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
                  onClick={() => setCurrentIdx((p) => Math.max(0, p - 1))}
                >
                  <ArrowLeft size={16} />
                  <span>Previous</span>
                </button>

                <button
                  type="button"
                  className="stage-secondary-btn"
                  disabled={currentIdx >= total - 1 || submitting}
                  onClick={() =>
                    setCurrentIdx((p) => Math.min(total - 1, p + 1))
                  }
                >
                  <span>Next</span>
                  <ArrowRight size={16} />
                </button>
              </div>

              <button
                type="button"
                className="stage-primary-btn"
                disabled={submitting}
                onClick={handleFinalSubmit}
              >
                {submitting ? (
                  <Loader2 size={16} className="assessment-spin" />
                ) : (
                  <Send size={16} />
                )}
                <span>
                  {submitting
                    ? "Scoring & Unlocking Stage 2..."
                    : "Submit MCQ & Proceed to Coding"}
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
