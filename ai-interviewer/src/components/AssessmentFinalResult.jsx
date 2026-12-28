import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  LayoutDashboard,
  Lightbulb,
  ListChecks,
  Mic,
  Sparkles,
  Trophy,
} from "lucide-react";
import StageProgressBar from "./StageProgressBar";
import "./AssessmentStageWorkspace.css";

export default function AssessmentFinalResult({
  assessment,
  onBackToSetup,
  onViewDashboard,
}) {
  const report = assessment?.finalResult || {};
  const mcq = report.mcq || assessment?.mcq || {};
  const coding = report.coding || assessment?.coding || {};
  const vw = report.voiceWritten || assessment?.voiceWritten || {};
  const overall = report.overall || {};

  const combinedScore =
    Number.isFinite(Number(overall.overallScore))
      ? Number(overall.overallScore)
      : Math.round(
          ((Number(mcq.score) || 0) +
            (Number(coding.score) || 0) +
            (Number(vw.score) || 0)) /
            3
        );

  return (
    <div className="assessment-page">
      <div className="assessment-shell">
        <header className="assessment-topbar">
          <div className="assessment-topbar-left">
            <span className="assessment-meta-pill">
              {assessment?.role} • {assessment?.difficulty}
            </span>
          </div>

          <StageProgressBar
            currentStage="completed"
            mcqLocked={true}
            codingLocked={true}
            voiceLocked={true}
          />

          <div className="assessment-topbar-right">
            <span className="final-completed-pill">
              <CheckCircle2 size={14} />
              <span>{overall.status || "COMPLETED"}</span>
            </span>
          </div>
        </header>

        {/* Overall Summary Banner */}
        <section className="assessment-card final-hero-card">
          <div className="final-hero-left">
            <div className="final-trophy-box">
              <Trophy size={32} />
            </div>
            <div>
              <span className="final-kicker">
                ALL 3 ROUNDS COMPLETED • SAVED TO INTERVIEW HISTORY
              </span>
              <h1>Final Interview Assessment Report</h1>
              <p>
                {overall.overallSummary ||
                  `You completed the MCQ, Coding, and Written & Voice rounds for ${
                    assessment?.role || "your target role"
                  }.`}
              </p>
            </div>
          </div>

          <div className="final-score-circle-box">
            <div className="final-score-circle">
              <strong>{combinedScore}</strong>
              <span>/100</span>
            </div>
            <span className="final-perf-label">
              {overall.performance || "Completed"}
            </span>
          </div>
        </section>

        {/* Round-Wise Cards Grid */}
        <div className="final-rounds-grid">
          {/* 1. MCQ Round Card */}
          <section className="assessment-card round-summary-card">
            <div className="round-card-head">
              <div className="round-title">
                <ListChecks size={18} />
                <h2>Stage 1: MCQ Round</h2>
              </div>
              <span className="round-score-pill">{mcq.score ?? 0}%</span>
            </div>

            <div className="round-metrics-list">
              <div>
                <span>Total Questions</span>
                <strong>{mcq.totalQuestions ?? 0}</strong>
              </div>
              <div>
                <span>Correct Answers</span>
                <strong className="text-pass">{mcq.correctCount ?? 0}</strong>
              </div>
              <div>
                <span>Incorrect Answers</span>
                <strong className="text-fail">{mcq.incorrectCount ?? 0}</strong>
              </div>
              <div>
                <span>MCQ Score</span>
                <strong>{mcq.score ?? 0}/100</strong>
              </div>
            </div>
          </section>

          {/* 2. Coding Round Card */}
          <section className="assessment-card round-summary-card">
            <div className="round-card-head">
              <div className="round-title">
                <Code2 size={18} />
                <h2>Stage 2: Coding Round</h2>
              </div>
              <span className="round-score-pill">{coding.score ?? 0}%</span>
            </div>

            <div className="round-metrics-list">
              <div>
                <span>Total Coding Questions</span>
                <strong>{coding.totalQuestions ?? 0}</strong>
              </div>
              <div>
                <span>Passed Test Cases</span>
                <strong className="text-pass">{coding.passedTests ?? 0}</strong>
              </div>
              <div>
                <span>Failed Test Cases</span>
                <strong className="text-fail">{coding.failedTests ?? 0}</strong>
              </div>
              <div>
                <span>Coding Score</span>
                <strong>{coding.score ?? 0}/100</strong>
              </div>
            </div>
          </section>

          {/* 3. Written & Voice Card */}
          <section className="assessment-card round-summary-card">
            <div className="round-card-head">
              <div className="round-title">
                <Mic size={18} />
                <h2>Stage 3: Written &amp; Voice</h2>
              </div>
              <span className="round-score-pill">{vw.score ?? 0}%</span>
            </div>

            <div className="round-metrics-list">
              <div>
                <span>Total Questions</span>
                <strong>{vw.totalQuestions ?? 0}</strong>
              </div>
              <div>
                <span>Answers Submitted</span>
                <strong className="text-pass">{vw.answeredCount ?? 0}</strong>
              </div>
              <div>
                <span>Round Score</span>
                <strong>{vw.score ?? 0}/100</strong>
              </div>
              <div>
                <span>Completion Status</span>
                <strong className="text-pass">Submitted</strong>
              </div>
            </div>
          </section>
        </div>

        {/* Written/Voice Communication, Technical Feedback, Strengths & Improvement Areas */}
        <section className="assessment-card final-ai-panel">
          <div className="final-ai-head">
            <Sparkles size={19} />
            <h2>AI Evaluation &amp; Round-Wise Feedback</h2>
          </div>

          <div className="vw-rubric-grid">
            <div className="vw-rubric-box">
              <small>Communication Feedback</small>
              <p>
                {vw.communicationFeedback ||
                  "Evaluated across your spoken transcripts and written explanations."}
              </p>
            </div>
            <div className="vw-rubric-box">
              <small>Technical Knowledge Feedback</small>
              <p>
                {vw.technicalFeedback ||
                  "Evaluated across conceptual MCQs, coding execution, and Stage 3 responses."}
              </p>
            </div>
          </div>

          <div className="vw-feedback-columns">
            <div className="vw-list-box pass">
              <strong>Key Strengths</strong>
              <ul>
                {(overall.strengths || vw.strengths || []).length > 0 ? (
                  (overall.strengths || vw.strengths).map((s, i) => (
                    <li key={i}>{s}</li>
                  ))
                ) : (
                  <li>Completed all three assessment rounds consistently.</li>
                )}
              </ul>
            </div>

            <div className="vw-list-box warn">
              <strong>Improvement Areas</strong>
              <ul>
                {(overall.weaknesses || vw.improvements || []).length > 0 ? (
                  (overall.weaknesses || vw.improvements).map((s, i) => (
                    <li key={i}>{s}</li>
                  ))
                ) : (
                  <li>Keep practicing timed algorithmic edge cases.</li>
                )}
              </ul>
            </div>
          </div>

          {overall.suggestions?.length > 0 && (
            <div className="vw-improved-answer">
              <strong>
                <Lightbulb size={14} /> Recommended Next Steps
              </strong>
              <ul>
                {overall.suggestions.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <div className="final-result-actions">
          <button
            type="button"
            className="stage-secondary-btn"
            onClick={onBackToSetup}
          >
            <ArrowLeft size={16} />
            <span>Back to Setup</span>
          </button>

          <button
            type="button"
            className="stage-primary-btn"
            onClick={onViewDashboard}
          >
            <LayoutDashboard size={16} />
            <span>View Dashboard &amp; History</span>
          </button>
        </div>
      </div>
    </div>
  );
}
