import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Lightbulb,
  Loader2,
  MessageSquare,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { getInterviewByIdApi } from "../utils/api";
import {
  buildInterviewReportSummary,
  downloadInterviewReportPdf,
} from "../utils/interviewReportPdf";
import "./InterviewReportPage.css";

function fmtDate(d) {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export default function InterviewReportPage({
  interviewId,
  user,
  onBackToDashboard,
  onAuthExpired,
}) {
  const [interview, setInterview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pdfNotice, setPdfNotice] = useState("");

  useEffect(() => {
    let active = true;
    getInterviewByIdApi(interviewId)
      .then((res) => {
        if (!active) return;
        setInterview(res?.interview || null);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 401 && onAuthExpired) {
          onAuthExpired();
          return;
        }
        setError(err?.message || "Unable to load this interview report.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [interviewId, onAuthExpired]);

  const metrics = useMemo(
    () => (interview ? buildInterviewReportSummary(interview) : null),
    [interview]
  );

  const sectionChartData = useMemo(() => {
    if (!metrics) return [];
    const items = [];
    if (metrics.mcqScore !== null) items.push({ name: "MCQ", score: metrics.mcqScore });
    if (metrics.codingScore !== null) items.push({ name: "Coding", score: metrics.codingScore });
    if (metrics.writtenVoiceScore !== null) {
      items.push({ name: "Written / Voice", score: metrics.writtenVoiceScore });
    }
    items.push({ name: "Overall", score: metrics.overallScore });
    return items;
  }, [metrics]);

  const answerPieData = useMemo(() => {
    if (!metrics) return [];
    return [
      { name: "Correct", value: metrics.correctAnswers, color: "#10b981" },
      { name: "Incorrect", value: metrics.incorrectAnswers, color: "#ef4444" },
      { name: "Unanswered", value: metrics.unansweredQuestions, color: "#64748b" },
    ].filter((d) => d.value > 0);
  }, [metrics]);

  const handleDownloadPdf = () => {
    setPdfNotice("");
    setError("");
    try {
      const fileName = downloadInterviewReportPdf({
        interview,
        userName: user?.name || "Candidate",
      });
      setPdfNotice(`PDF downloaded successfully: ${fileName}`);
    } catch (err) {
      setError(err?.message || "Failed to generate PDF report.");
    }
  };

  return (
    <div className="irp-page">
      <div className="irp-shell">
        <header className="irp-topbar">
          <button
            type="button"
            className="irp-btn secondary"
            onClick={onBackToDashboard}
          >
            <ArrowLeft size={15} />
            <span>Back to Dashboard</span>
          </button>

          <button
            type="button"
            className="irp-btn primary"
            disabled={!interview || loading}
            onClick={handleDownloadPdf}
          >
            <Download size={16} />
            <span>Download PDF Report</span>
          </button>
        </header>

        {pdfNotice && (
          <div className="irp-banner success" role="status">
            <CheckCircle2 size={16} />
            <span>{pdfNotice}</span>
          </div>
        )}

        {error && (
          <div className="irp-banner error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="irp-status-box" role="status">
            <Loader2 size={22} className="irp-spin" />
            <span>Loading your interview report from MongoDB...</span>
          </div>
        ) : !interview || !metrics ? (
          <div className="irp-status-box">
            <FileText size={22} />
            <span>Interview report not found or you do not have access.</span>
          </div>
        ) : (
          <>
            {/* Hero Summary Banner */}
            <section className="irp-hero">
              <div>
                <span className="irp-kicker">
                  <Sparkles size={13} />
                  INTERVIEWAI OFFICIAL REPORT
                </span>
                <h1>{interview.role || "Mock Interview"} Report</h1>
                <p>
                  Candidate: <strong>{user?.name || "Candidate"}</strong> •{" "}
                  {fmtDate(interview.date)} • {interview.type || interview.interviewMode} •{" "}
                  {interview.difficulty || "Medium"}
                </p>
              </div>

              <div className="irp-score-orb">
                <strong>{metrics.overallScore}/100</strong>
                <span>{metrics.performance}</span>
              </div>
            </section>

            {/* Score & Status KPIs */}
            <section className="irp-kpi-grid" aria-label="Interview Scores">
              <div className="irp-kpi-card">
                <small>Overall Score</small>
                <strong>{metrics.overallScore}%</strong>
                <span>Status: {metrics.status}</span>
              </div>
              <div className="irp-kpi-card">
                <small>MCQ Score</small>
                <strong>
                  {metrics.mcqScore !== null ? `${metrics.mcqScore}%` : "N/A"}
                </strong>
                <span>Objective knowledge</span>
              </div>
              <div className="irp-kpi-card">
                <small>Coding Score</small>
                <strong>
                  {metrics.codingScore !== null ? `${metrics.codingScore}%` : "N/A"}
                </strong>
                <span>Problem solving &amp; tests</span>
              </div>
              <div className="irp-kpi-card">
                <small>Written / Voice Score</small>
                <strong>
                  {metrics.writtenVoiceScore !== null
                    ? `${metrics.writtenVoiceScore}%`
                    : "N/A"}
                </strong>
                <span>
                  Attempted: {metrics.attemptedQuestions}/{metrics.totalQuestions}
                </span>
              </div>
            </section>

            {/* Performance Visualizations */}
            <section className="irp-grid-2">
              <article className="irp-card">
                <h2>
                  <TrendingUp size={17} /> Section-Wise Performance
                </h2>
                <div style={{ width: "100%", height: 260 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sectionChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                      <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          background: "#0d1220",
                          border: "1px solid #2b234d",
                          borderRadius: 8,
                        }}
                      />
                      <Bar dataKey="score" name="Score (%)" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </article>

              <article className="irp-card">
                <h2>
                  <Target size={17} /> Correct vs Incorrect Answers
                </h2>
                {answerPieData.length === 0 ? (
                  <p>No graded answer counts saved for this session.</p>
                ) : (
                  <div style={{ width: "100%", height: 260 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={answerPieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={86}
                          label
                        >
                          {answerPieData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background: "#0d1220",
                            border: "1px solid #2b234d",
                            borderRadius: 8,
                          }}
                        />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </article>
            </section>

            {/* Performance Summary */}
            <article className="irp-card purple">
              <h2>
                <Sparkles size={17} /> Performance Summary
              </h2>
              <p>{metrics.summary}</p>
            </article>

            {/* AI-Powered Feedback Grid */}
            <section className="irp-grid-2">
              <article className="irp-card pass">
                <h2>
                  <CheckCircle2 size={17} /> Technical Strengths
                </h2>
                {metrics.strengths.length > 0 ? (
                  <ul className="irp-list">
                    {metrics.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                ) : (
                  <p>Complete more detailed answers to unlock richer strengths.</p>
                )}
              </article>

              <article className="irp-card warn">
                <h2>
                  <AlertCircle size={17} /> Weak Areas &amp; Needs Improvement
                </h2>
                {metrics.improvementAreas.length > 0 ? (
                  <ul className="irp-list">
                    {metrics.improvementAreas.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                ) : (
                  <p>No major weak areas flagged in this interview.</p>
                )}
              </article>

              <article className="irp-card info">
                <h2>
                  <MessageSquare size={17} /> Communication Feedback
                </h2>
                <p>{metrics.communicationFeedback}</p>
              </article>

              <article className="irp-card purple">
                <h2>
                  <Target size={17} /> Problem-Solving Feedback
                </h2>
                <p>{metrics.problemSolvingFeedback}</p>
              </article>
            </section>

            {/* Personalized Recommendations */}
            <article className="irp-card pass">
              <h2>
                <Lightbulb size={17} /> Personalized Recommendations
              </h2>
              {metrics.recommendations.length > 0 ? (
                <ul className="irp-list">
                  {metrics.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              ) : (
                <p>Continue practicing targeted mock interviews and weak roadmap topics.</p>
              )}
            </article>

            {/* Question Breakdown */}
            {(interview.responses || []).length > 0 && (
              <article className="irp-card">
                <h2>
                  <FileText size={17} /> Question-by-Question Breakdown
                </h2>
                <div className="irp-table-wrap">
                  <table className="irp-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Question / Problem</th>
                        <th>Score</th>
                        <th>Feedback</th>
                      </tr>
                    </thead>
                    <tbody>
                      {interview.responses.map((resp, idx) => (
                        <tr key={idx}>
                          <td>{idx + 1}</td>
                          <td>{resp.questionTitle || resp.question || `Question ${idx + 1}`}</td>
                          <td>{Math.round(Number(resp.score) || 0)}/100</td>
                          <td>{resp.feedback || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            )}
          </>
        )}
      </div>
    </div>
  );
}
