import { useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Download,
  FileJson,
  LayoutDashboard,
  Lightbulb,
  ListChecks,
  Mic,
  Printer,
  RotateCcw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import StageProgressBar from "./StageProgressBar";
import { getInterviewHistory } from "../utils/interviewHistory";
import "./AssessmentStageWorkspace.css";
import "./AssessmentFinalResult.css";

function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (s === 0) return "N/A";
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
}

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

  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [showMcqBreakdown, setShowMcqBreakdown] = useState(false);

  // Load real authenticated user interview history from MongoDB for historical comparison
  useEffect(() => {
    let active = true;
    getInterviewHistory()
      .then((items) => {
        if (!active) return;
        setHistoryItems(Array.isArray(items) ? items : []);
      })
      .catch((err) => {
        if (!active) return;
        setHistoryError(err?.message || "Unable to load interview history.");
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const mcqScore = Number.isFinite(Number(mcq.score)) ? Number(mcq.score) : 0;
  const codingScore = Number.isFinite(Number(coding.score))
    ? Number(coding.score)
    : 0;
  const vwScore = Number.isFinite(Number(vw.score)) ? Number(vw.score) : 0;

  const combinedScore = Number.isFinite(Number(overall.overallScore))
    ? Number(overall.overallScore)
    : Math.round(mcqScore * 0.25 + codingScore * 0.45 + vwScore * 0.3);

  const mcqTotal = Number(mcq.totalQuestions) || 0;
  const mcqCorrect = Number(mcq.correctCount) || 0;
  const mcqUnanswered = Number.isFinite(Number(mcq.unansweredCount))
    ? Number(mcq.unansweredCount)
    : 0;
  const mcqIncorrect = Number.isFinite(Number(mcq.incorrectCount))
    ? Number(mcq.incorrectCount)
    : Math.max(0, mcqTotal - mcqCorrect - mcqUnanswered);
  const mcqAttempted = Number.isFinite(Number(mcq.attemptedCount))
    ? Number(mcq.attemptedCount)
    : Math.max(0, mcqTotal - mcqUnanswered);
  const mcqAccuracy = Number.isFinite(Number(mcq.accuracyPct))
    ? Number(mcq.accuracyPct)
    : mcqAttempted > 0
    ? Math.round((mcqCorrect / mcqAttempted) * 100)
    : 0;

  const mcqBreakdown = Array.isArray(mcq.questionBreakdown)
    ? mcq.questionBreakdown
    : [];
  const codingQuestionResults = useMemo(
    () => (Array.isArray(coding.questionResults) ? coding.questionResults : []),
    [coding.questionResults]
  );
  const vwQuestions = useMemo(
    () => (Array.isArray(vw.questions) ? vw.questions : []),
    [vw.questions]
  );
  const plan = overall.improvementPlan || {};

  // Chart datasets derived strictly from real MongoDB evaluation results
  const sectionChartData = useMemo(
    () => [
      { section: "MCQ (25%)", score: mcqScore, fill: "#a855f7" },
      { section: "Coding (45%)", score: codingScore, fill: "#06b6d4" },
      { section: "Voice & Text (30%)", score: vwScore, fill: "#22c55e" },
    ],
    [codingScore, mcqScore, vwScore]
  );

  const mcqDonutData = useMemo(
    () =>
      [
        { name: "Correct", value: mcqCorrect, color: "#22c55e" },
        { name: "Incorrect", value: mcqIncorrect, color: "#ef4444" },
        { name: "Unanswered", value: mcqUnanswered, color: "#64748b" },
      ].filter((d) => d.value > 0),
    [mcqCorrect, mcqIncorrect, mcqUnanswered]
  );

  const codingBarData = useMemo(
    () =>
      codingQuestionResults.map((c, idx) => ({
        name: c.title ? `Q${idx + 1}: ${c.title.slice(0, 14)}` : `Coding Q${idx + 1}`,
        passed: Number(c.passedTests) || 0,
        failed: Math.max(
          0,
          (Number(c.totalTests) || 0) - (Number(c.passedTests) || 0)
        ),
      })),
    [codingQuestionResults]
  );

  const vwChartData = useMemo(
    () =>
      vwQuestions.map((q, idx) => ({
        name: `Q${idx + 1} (${q.answerMethod || "text"})`,
        score: Number.isFinite(Number(q.score)) ? Number(q.score) : 0,
      })),
    [vwQuestions]
  );

  const historySeries = useMemo(() => {
    const sorted = [...historyItems].sort(
      (a, b) => new Date(a.date || a.createdAt) - new Date(b.date || b.createdAt)
    );
    return sorted.slice(-10).map((item, idx) => ({
      label: `#${idx + 1} ${item.role ? String(item.role).split(" ")[0] : "Int"}`,
      score: Number(item.score) || 0,
      id: item._id || item.id,
      assessmentId: item.assessmentId || "",
      mcq: item.stageReport?.mcq?.score ?? null,
      coding: item.stageReport?.coding?.score ?? null,
      vw: item.stageReport?.voiceWritten?.score ?? null,
    }));
  }, [historyItems]);

  const previousInterview = useMemo(() => {
    const currentId = String(assessment?.completedInterviewId || "");
    const currentAssessmentId = String(assessment?.assessmentId || "");
    const prior = historyItems.filter(
      (item) =>
        String(item._id || item.id) !== currentId &&
        (!currentAssessmentId || item.assessmentId !== currentAssessmentId)
    );
    return prior.length > 0 ? prior[0] : null;
  }, [assessment?.assessmentId, assessment?.completedInterviewId, historyItems]);

  const scoreDelta =
    previousInterview && Number.isFinite(Number(previousInterview.score))
      ? combinedScore - Number(previousInterview.score)
      : null;

  const handlePrintPdf = () => {
    window.print();
  };

  const handleDownloadJson = () => {
    const payload = {
      assessmentId: assessment?.assessmentId,
      role: assessment?.role,
      difficulty: assessment?.difficulty,
      completedAt: report.completedAt || new Date().toISOString(),
      overall: {
        overallScore: combinedScore,
        performance: overall.performance,
        weights: overall.weights || { mcq: 25, coding: 45, voiceWritten: 30 },
        formulaText: overall.formulaText || "",
      },
      mcq: {
        totalQuestions: mcqTotal,
        attemptedCount: mcqAttempted,
        correctCount: mcqCorrect,
        incorrectCount: mcqIncorrect,
        unansweredCount: mcqUnanswered,
        accuracyPct: mcqAccuracy,
        score: mcqScore,
      },
      coding: {
        totalQuestions: coding.totalQuestions ?? codingQuestionResults.length,
        passedTests: coding.passedTests ?? 0,
        failedTests: coding.failedTests ?? 0,
        totalTests: coding.totalTests ?? 0,
        score: codingScore,
        questionResults: codingQuestionResults,
      },
      voiceWritten: {
        totalQuestions: vw.totalQuestions ?? vwQuestions.length,
        answeredCount: vw.answeredCount ?? 0,
        score: vwScore,
      },
      strengths: overall.strengths || vw.strengths || [],
      weaknesses: overall.weaknesses || vw.improvements || [],
      improvementPlan: plan,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `interviewai-analytics-${assessment?.assessmentId || "report"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="assessment-page result-dashboard-page">
      <div className="assessment-shell">
        <header className="assessment-topbar no-print">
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

        {/* Hero Score Card */}
        <section className="assessment-card final-hero-card">
          <div className="final-hero-left">
            <div className="final-trophy-box">
              <Trophy size={32} />
            </div>
            <div>
              <span className="final-kicker">
                AI-POWERED RESULT DASHBOARD • SAVED TO MONGODB HISTORY
              </span>
              <h1>Final Interview Assessment Report</h1>
              <p>
                {overall.overallSummary ||
                  `Completed MCQ, Coding, and Written & Voice rounds for ${
                    assessment?.role || "your target role"
                  }.`}
              </p>
              <p className="final-formula-note">
                {overall.formulaText ||
                  `Weighted Score = (MCQ ${mcqScore} × 25%) + (Coding ${codingScore} × 45%) + (Written & Voice ${vwScore} × 30%) = ${combinedScore}/100`}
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
            {scoreDelta !== null && (
              <span
                className={`final-delta-pill ${
                  scoreDelta >= 0 ? "up" : "down"
                }`}
              >
                {scoreDelta >= 0 ? (
                  <TrendingUp size={13} />
                ) : (
                  <TrendingDown size={13} />
                )}
                {scoreDelta >= 0 ? `+${scoreDelta}` : scoreDelta} vs last
              </span>
            )}
          </div>
        </section>

        {/* Top KPI Strip */}
        <div className="result-kpi-grid">
          <div className="result-kpi-card">
            <small>Total Questions</small>
            <strong>
              {overall.totalQuestions ??
                mcqTotal + codingQuestionResults.length + vwQuestions.length}
            </strong>
          </div>
          <div className="result-kpi-card">
            <small>Attempted</small>
            <strong>{overall.attemptedQuestions ?? mcqAttempted}</strong>
          </div>
          <div className="result-kpi-card">
            <small>MCQ Correct</small>
            <strong className="text-pass">{mcqCorrect}</strong>
          </div>
          <div className="result-kpi-card">
            <small>MCQ Incorrect</small>
            <strong className="text-fail">{mcqIncorrect}</strong>
          </div>
          <div className="result-kpi-card">
            <small>Unanswered</small>
            <strong>{overall.unansweredQuestions ?? mcqUnanswered}</strong>
          </div>
          <div className="result-kpi-card">
            <small>
              <Clock size={12} /> Duration
            </small>
            <strong>{formatDuration(report.totalDurationSeconds)}</strong>
          </div>
        </div>

        {/* Performance Analytics Charts */}
        <section className="assessment-card analytics-section">
          <div className="final-ai-head">
            <BarChart3 size={19} />
            <h2>Performance Analytics</h2>
          </div>

          <div className="analytics-charts-grid">
            <div className="analytics-chart-card">
              <h3>Section-Wise Score (%)</h3>
              <div className="chart-frame">
                <ResponsiveContainer width="100%" height={230}>
                  <BarChart data={sectionChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="section" stroke="#94a3b8" fontSize={12} />
                    <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        background: "#0f172a",
                        border: "1px solid #334155",
                        borderRadius: 8,
                        color: "#f8fafc",
                      }}
                    />
                    <Bar dataKey="score" radius={[6, 6, 0, 0]}>
                      {sectionChartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="analytics-chart-card">
              <h3>MCQ Accuracy ({mcqAccuracy}%)</h3>
              <div className="chart-frame">
                {mcqDonutData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={230}>
                    <PieChart>
                      <Pie
                        data={mcqDonutData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {mcqDonutData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: 8,
                          color: "#f8fafc",
                        }}
                      />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="chart-empty-state">No MCQ data recorded.</div>
                )}
              </div>
            </div>

            <div className="analytics-chart-card">
              <h3>Coding Test Case Results</h3>
              <div className="chart-frame">
                {codingBarData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={230}>
                    <BarChart data={codingBarData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          background: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: 8,
                          color: "#f8fafc",
                        }}
                      />
                      <Legend />
                      <Bar dataKey="passed" stackId="a" fill="#22c55e" name="Passed" />
                      <Bar dataKey="failed" stackId="a" fill="#ef4444" name="Failed" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="chart-empty-state">No coding submissions found.</div>
                )}
              </div>
            </div>

            <div className="analytics-chart-card">
              <h3>Written &amp; Voice Scores</h3>
              <div className="chart-frame">
                {vwChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={230}>
                    <BarChart data={vwChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                      <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
                      <Tooltip
                        contentStyle={{
                          background: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: 8,
                          color: "#f8fafc",
                        }}
                      />
                      <Bar dataKey="score" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="chart-empty-state">No Stage 3 scores recorded.</div>
                )}
              </div>
            </div>
          </div>

          {/* Historical Performance Line Chart */}
          <div className="analytics-chart-card history-chart-wide">
            <div className="history-chart-head">
              <h3>Interview History Progress</h3>
              {previousInterview && (
                <span>
                  Previous Score: <strong>{previousInterview.score}/100</strong>
                </span>
              )}
            </div>
            <div className="chart-frame">
              {historyLoading ? (
                <div className="chart-empty-state">Loading interview history...</div>
              ) : historyError ? (
                <div className="chart-empty-state">{historyError}</div>
              ) : historySeries.length >= 2 ? (
                <ResponsiveContainer width="100%" height={220}>
                  <LineChart data={historySeries}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                    <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        background: "#0f172a",
                        border: "1px solid #334155",
                        borderRadius: 8,
                        color: "#f8fafc",
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="score"
                      stroke="#a855f7"
                      strokeWidth={3}
                      dot={{ r: 4, fill: "#c084fc" }}
                      name="Overall Score"
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="chart-empty-state">
                  Complete another interview to unlock your multi-interview trend graph.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Detailed Round-Wise Cards */}
        <div className="final-rounds-grid">
          <section className="assessment-card round-summary-card">
            <div className="round-card-head">
              <div className="round-title">
                <ListChecks size={18} />
                <h2>MCQ Round</h2>
              </div>
              <span className="round-score-pill">{mcqScore}%</span>
            </div>
            <div className="round-metrics-list">
              <div><span>Total</span><strong>{mcqTotal}</strong></div>
              <div><span>Attempted</span><strong>{mcqAttempted}</strong></div>
              <div><span>Correct</span><strong className="text-pass">{mcqCorrect}</strong></div>
              <div><span>Incorrect</span><strong className="text-fail">{mcqIncorrect}</strong></div>
              <div><span>Unanswered</span><strong>{mcqUnanswered}</strong></div>
              <div><span>Accuracy</span><strong>{mcqAccuracy}%</strong></div>
            </div>
            {mcqBreakdown.length > 0 && (
              <button
                type="button"
                className="breakdown-toggle-btn no-print"
                onClick={() => setShowMcqBreakdown((p) => !p)}
              >
                <span>
                  {showMcqBreakdown ? "Hide" : "View"} Question-Wise Analysis
                </span>
                {showMcqBreakdown ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
            )}
          </section>

          <section className="assessment-card round-summary-card">
            <div className="round-card-head">
              <div className="round-title">
                <Code2 size={18} />
                <h2>Coding Round</h2>
              </div>
              <span className="round-score-pill">{codingScore}%</span>
            </div>
            <div className="round-metrics-list">
              <div><span>Problems</span><strong>{coding.totalQuestions ?? codingQuestionResults.length}</strong></div>
              <div><span>Passed Tests</span><strong className="text-pass">{coding.passedTests ?? 0}</strong></div>
              <div><span>Failed Tests</span><strong className="text-fail">{coding.failedTests ?? 0}</strong></div>
              <div><span>Total Tests</span><strong>{coding.totalTests ?? 0}</strong></div>
              <div><span>Score</span><strong>{codingScore}/100</strong></div>
            </div>
          </section>

          <section className="assessment-card round-summary-card">
            <div className="round-card-head">
              <div className="round-title">
                <Mic size={18} />
                <h2>Written &amp; Voice</h2>
              </div>
              <span className="round-score-pill">{vwScore}%</span>
            </div>
            <div className="round-metrics-list">
              <div><span>Total Prompts</span><strong>{vw.totalQuestions ?? vwQuestions.length}</strong></div>
              <div><span>Answered</span><strong className="text-pass">{vw.answeredCount ?? 0}</strong></div>
              <div><span>Written</span><strong>{vw.writtenCount ?? 0}</strong></div>
              <div><span>Voice / Mixed</span><strong>{(vw.voiceCount ?? 0) + (vw.mixedCount ?? 0)}</strong></div>
              <div><span>Round Score</span><strong>{vwScore}/100</strong></div>
            </div>
          </section>
        </div>

        {/* Collapsible MCQ Question-Wise Analysis */}
        {showMcqBreakdown && mcqBreakdown.length > 0 && (
          <section className="assessment-card detail-breakdown-card">
            <h2>MCQ Question-Wise Analysis</h2>
            <div className="mcq-analysis-list">
              {mcqBreakdown.map((item) => (
                <div
                  key={item.index}
                  className={`mcq-analysis-row ${
                    item.isCorrect ? "ok" : item.isUnanswered ? "skip" : "bad"
                  }`}
                >
                  <div className="mcq-analysis-top">
                    <strong>
                      Q{item.index} • {item.topic}
                    </strong>
                    <span className="mcq-analysis-badge">
                      {item.isCorrect ? (
                        <><CheckCircle2 size={13} /> Correct</>
                      ) : item.isUnanswered ? (
                        "Unanswered"
                      ) : (
                        <><XCircle size={13} /> Incorrect</>
                      )}
                    </span>
                  </div>
                  <p>{item.question}</p>
                  <div className="mcq-analysis-meta">
                    <span>Your Answer: <strong>{item.selectedOption || "Not answered"}</strong></span>
                    <span>Correct Answer: <strong className="text-pass">{item.correctOption || "N/A"}</strong></span>
                  </div>
                  {item.explanation && <small>{item.explanation}</small>}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Coding Question-Wise Details */}
        {codingQuestionResults.length > 0 && (
          <section className="assessment-card detail-breakdown-card">
            <div className="final-ai-head">
              <Code2 size={19} />
              <h2>Coding Problem Breakdown</h2>
            </div>
            <div className="coding-detail-grid">
              {codingQuestionResults.map((c, idx) => (
                <div key={idx} className="coding-detail-box">
                  <div className="round-card-head">
                    <strong>Q{idx + 1}: {c.title || `Coding Problem ${idx + 1}`}</strong>
                    <span className="round-score-pill">{c.score ?? 0}%</span>
                  </div>
                  <div className="coding-detail-meta">
                    <span>Language: <strong>{(c.language || assessment?.codingLanguage || "").toUpperCase()}</strong></span>
                    <span>Passed: <strong className="text-pass">{c.passedTests ?? 0}/{c.totalTests ?? 0}</strong></span>
                    <span>Failed: <strong className="text-fail">{Math.max(0, (Number(c.totalTests) || 0) - (Number(c.passedTests) || 0))}</strong></span>
                    <span>Status: <strong>{c.executionStatus || "Submitted"}</strong></span>
                    {Number(c.timeTakenSeconds) > 0 && (
                      <span>Time: <strong>{formatDuration(c.timeTakenSeconds)}</strong></span>
                    )}
                  </div>
                  {c.submittedCode && (
                    <pre className="coding-detail-code">{c.submittedCode}</pre>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* AI Evaluation, Strengths, Weaknesses & Personalized Improvement Plan */}
        <section className="assessment-card final-ai-panel">
          <div className="final-ai-head">
            <Sparkles size={19} />
            <h2>AI Evaluation, Strengths &amp; Personalized Improvement Plan</h2>
          </div>

          <div className="vw-rubric-grid">
            <div className="vw-rubric-box">
              <small>Communication Clarity Feedback</small>
              <p>
                {vw.communicationFeedback ||
                  "Evaluated across your saved written and spoken answers."}
              </p>
            </div>
            <div className="vw-rubric-box">
              <small>Technical Knowledge Feedback</small>
              <p>
                {vw.technicalFeedback ||
                  "Evaluated across MCQs, coding tests, and Stage 3 explanations."}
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
              <strong>Areas to Improve</strong>
              <ul>
                {(overall.weaknesses || vw.improvements || []).length > 0 ? (
                  (overall.weaknesses || vw.improvements).map((s, i) => (
                    <li key={i}>{s}</li>
                  ))
                ) : (
                  <li>Continue practicing edge cases under timed conditions.</li>
                )}
              </ul>
            </div>
          </div>

          <div className="improvement-plan-grid">
            {plan.studyTopics?.length > 0 && (
              <div className="plan-card">
                <strong><Lightbulb size={14} /> Topics to Study</strong>
                <ul>{plan.studyTopics.map((t, i) => <li key={i}>{t}</li>)}</ul>
              </div>
            )}
            {plan.codingConcepts?.length > 0 && (
              <div className="plan-card">
                <strong><Code2 size={14} /> Coding Concepts</strong>
                <ul>{plan.codingConcepts.map((t, i) => <li key={i}>{t}</li>)}</ul>
              </div>
            )}
            {plan.communicationSkills?.length > 0 && (
              <div className="plan-card">
                <strong><Mic size={14} /> Communication Focus</strong>
                <ul>{plan.communicationSkills.map((t, i) => <li key={i}>{t}</li>)}</ul>
              </div>
            )}
            {plan.learningPriorities?.length > 0 && (
              <div className="plan-card">
                <strong><Trophy size={14} /> Learning Priorities</strong>
                <ul>{plan.learningPriorities.map((t, i) => <li key={i}>{t}</li>)}</ul>
              </div>
            )}
          </div>
        </section>

        {/* Actions Bar */}
        <div className="final-result-actions no-print">
          <div className="result-export-group">
            <button
              type="button"
              className="stage-secondary-btn"
              onClick={handlePrintPdf}
            >
              <Download size={16} />
              <span>Download PDF</span>
            </button>
            <button
              type="button"
              className="stage-secondary-btn"
              onClick={handlePrintPdf}
            >
              <Printer size={16} />
              <span>Print Result</span>
            </button>
            <button
              type="button"
              className="stage-secondary-btn"
              onClick={handleDownloadJson}
            >
              <FileJson size={16} />
              <span>Export Analytics</span>
            </button>
          </div>

          <div className="result-export-group">
            <button
              type="button"
              className="stage-secondary-btn"
              onClick={onBackToSetup}
            >
              <RotateCcw size={16} />
              <span>Retake Interview</span>
            </button>
            <button
              type="button"
              className="stage-primary-btn"
              onClick={onViewDashboard}
            >
              <LayoutDashboard size={16} />
              <span>Back to Dashboard</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
