import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import {
  Bot,
  BriefcaseBusiness,
  Target,
  Sparkles,
  Clock,
  ArrowRight,
  ChevronDown,
  Home,
  PlayCircle,
  FileText,
  Trophy,
  LogOut,
  Trash2,
  RefreshCw,
  AlertCircle,
  Upload,
  X,
  Eye,
  CheckCircle,
  Compass,
  Bell,
} from "lucide-react";
import NotificationSettings from "../components/NotificationSettings";

import {
  getDashboardHistory,
  deleteInterviewHistory,
} from "../utils/interviewHistory";
import {
  uploadResumeApi,
  deleteResumeApi,
  getRoadmapApi,
} from "../utils/api";
import "./Dashboard.css";

const SKILL_COLORS = ["#7c3aed", "#38bdf8", "#10b981", "#f59e0b"];
const MAX_PDF_BYTES = 5 * 1024 * 1024;

function formatDisplayName(rawName) {
  if (!rawName || typeof rawName !== "string") return "Candidate";
  const cleaned = rawName.trim().split(/[\s._-]+/)[0];
  if (!cleaned) return "Candidate";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function formatDateLabel(rawDate) {
  if (!rawDate) return "Recently";
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return String(rawDate);
  return parsed.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function buildChartGeometry(points, width, height, padX, padY) {
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1
        ? padX + usableW / 2
        : padX + (idx / (points.length - 1)) * usableW;
    const clamped = Math.max(0, Math.min(10, pt.score10));
    const y = padY + usableH - (clamped / 10) * usableH;
    return { ...pt, x, y };
  });

  if (coords.length === 0) {
    return { coords: [], linePath: "", areaPath: "" };
  }

  let linePath = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 1; i < coords.length; i += 1) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midX = (prev.x + curr.x) / 2;
    linePath += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
  }

  const bottomY = padY + usableH;
  const last = coords[coords.length - 1];
  const areaPath = `${linePath} L ${last.x} ${bottomY} L ${coords[0].x} ${bottomY} Z`;

  return { coords, linePath, areaPath };
}

export default function Dashboard({
  user,
  onStartInterview,
  onOpenRoadmap,
  onViewReport,
  onBackHome,
  onLogout,
}) {
  const [profile, setProfile] = useState(user || null);
  const [history, setHistory] = useState([]);
  const [serverStats, setServerStats] = useState(null);
  const [roadmapState, setRoadmapState] = useState({
    loading: true,
    exists: false,
    roadmap: null,
    analysis: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [selectedInterview, setSelectedInterview] = useState(null);

  const [resume, setResume] = useState(null);
  const [selectedResumeFile, setSelectedResumeFile] = useState(null);
  const [resumeBusy, setResumeBusy] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const [resumeSuccess, setResumeSuccess] = useState("");
  const resumeInputRef = useRef(null);

  const [showAllHistory, setShowAllHistory] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredPoint, setHoveredPoint] = useState(null);

  const applyDashboardPayload = useCallback((data) => {
    if (data.user) setProfile(data.user);
    setServerStats(data.stats || null);
    setHistory(Array.isArray(data.interviews) ? data.interviews : []);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getDashboardHistory();
      applyDashboardPayload(data);
    } catch (err) {
      if (err.status === 401 && onLogout) {
        onLogout();
        return;
      }
      setError(err.message || "Failed to load your dashboard data.");
    } finally {
      setLoading(false);
    }
  }, [applyDashboardPayload, onLogout]);

  useEffect(() => {
    let active = true;
    getDashboardHistory()
      .then((data) => {
        if (!active) return;
        applyDashboardPayload(data);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401 && onLogout) {
          onLogout();
          return;
        }
        setError(err.message || "Failed to load your dashboard data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    getRoadmapApi()
      .then((res) => {
        if (!active) return;
        setRoadmapState({
          loading: false,
          exists: Boolean(res?.exists && res?.roadmap),
          roadmap: res?.roadmap || null,
          analysis: res?.analysis || null,
        });
      })
      .catch(() => {
        if (!active) return;
        setRoadmapState({
          loading: false,
          exists: false,
          roadmap: null,
          analysis: null,
        });
      });

    // Reset file input whenever Dashboard opens; never auto-load/reuse prior MongoDB PDF
    if (resumeInputRef.current) {
      resumeInputRef.current.value = "";
    }

    return () => {
      active = false;
    };
  }, [applyDashboardPayload, onLogout]);

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      await deleteInterviewHistory(id);
      if (selectedInterview?.id === id) setSelectedInterview(null);
      setHistory((prev) => prev.filter((item) => item.id !== id));
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Unable to delete interview.");
    } finally {
      setDeletingId(null);
    }
  };

  const resetResumeInput = () => {
    if (resumeInputRef.current) {
      resumeInputRef.current.value = "";
    }
  };

  const handleResumeSelect = (e) => {
    const file = e.target.files?.[0];
    setResumeError("");
    setResumeSuccess("");
    if (!file) {
      setSelectedResumeFile(null);
      return;
    }

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      resetResumeInput();
      setSelectedResumeFile(null);
      setResumeError("Only PDF files are allowed.");
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      resetResumeInput();
      setSelectedResumeFile(null);
      setResumeError("Resume file size must not exceed 5 MB.");
      return;
    }

    setSelectedResumeFile(file);
  };

  const handleClearSelectedResume = () => {
    setSelectedResumeFile(null);
    setResumeError("");
    resetResumeInput();
  };

  const handleResumeUpload = async () => {
    if (!selectedResumeFile) {
      setResumeError("Please select a PDF resume file first.");
      return;
    }

    setResumeError("");
    setResumeSuccess("");
    setResumeBusy(true);
    try {
      const data = await uploadResumeApi(selectedResumeFile);
      const uploaded = data.resume || null;
      setResume(uploaded);
      setSelectedResumeFile(null);
      resetResumeInput();
      setResumeSuccess(
        `Resume "${uploaded?.fileName || selectedResumeFile.name}" uploaded successfully!`
      );
    } catch (err) {
      if (err.status === 401 && onLogout) {
        onLogout();
        return;
      }
      setResumeError(err.message || "Failed to upload resume.");
    } finally {
      setResumeBusy(false);
    }
  };

  const handleResumeDelete = async () => {
    setResumeBusy(true);
    setResumeError("");
    setResumeSuccess("");
    try {
      await deleteResumeApi();
      setResume(null);
      setSelectedResumeFile(null);
      resetResumeInput();
    } catch (err) {
      setResumeError(err.message || "Failed to delete resume.");
    } finally {
      setResumeBusy(false);
    }
  };

  const displayName = formatDisplayName(
    profile?.name || profile?.email?.split("@")[0] || "Candidate"
  );
  const initials = displayName.slice(0, 2).toUpperCase();

  const metrics = useMemo(() => {
    if (serverStats) {
      return {
        total: serverStats.totalInterviews ?? history.length,
        avgOutOf10: Number(serverStats.avgScoreOutOf10 ?? 0).toFixed(1),
        strengthsPct: serverStats.bestScorePct ?? 0,
        hoursPracticed: Number(serverStats.hoursPracticed ?? 0).toFixed(1),
      };
    }

    const total = history.length;
    if (total === 0) {
      return {
        total: 0,
        avgOutOf10: "0.0",
        strengthsPct: 0,
        hoursPracticed: "0.0",
      };
    }

    const scores = history.map((item) => Number(item.score ?? 0));
    const avgPct = scores.reduce((sum, val) => sum + val, 0) / total;
    const bestPct = Math.max(...scores);
    const totalQuestions = history.reduce(
      (sum, item) => sum + Number(item.totalQuestions || item.questions || 5),
      0
    );

    return {
      total,
      avgOutOf10: (avgPct / 10).toFixed(1),
      strengthsPct: Math.round(bestPct),
      hoursPracticed: Math.max(0.2, (totalQuestions * 4) / 60).toFixed(1),
    };
  }, [serverStats, history]);

  const trendPoints = useMemo(() => {
    if (history.length === 0) return [];

    const ordered = [...history].slice(0, 8).reverse();
    return ordered.map((item, idx) => ({
      label: item.role ? item.role.split(" ")[0] : `Run ${idx + 1}`,
      score10: Number((Number(item.score ?? 0) / 10).toFixed(1)),
    }));
  }, [history]);

  const chart = useMemo(
    () => buildChartGeometry(trendPoints, 560, 210, 34, 20),
    [trendPoints]
  );

  const skillBreakdown = useMemo(() => {
    if (history.length === 0) {
      return [
        { name: "Technical / DSA", pct: 0, color: SKILL_COLORS[0] },
        { name: "System Design", pct: 0, color: SKILL_COLORS[1] },
        { name: "Communication", pct: 0, color: SKILL_COLORS[2] },
        { name: "Behavioral", pct: 0, color: SKILL_COLORS[3] },
      ];
    }

    let techCount = 0;
    let hrCount = 0;
    history.forEach((item) => {
      if ((item.type || "").toLowerCase() === "hr") hrCount += 1;
      else techCount += 1;
    });

    const total = Math.max(1, techCount + hrCount);
    const techShare = Math.round((techCount / total) * 65) + 15;
    const hrShare = Math.max(10, 100 - techShare - 22);

    return [
      {
        name: "Technical / DSA",
        pct: Math.round(techShare * 0.65),
        color: SKILL_COLORS[0],
      },
      {
        name: "System Design",
        pct: Math.round(techShare * 0.35),
        color: SKILL_COLORS[1],
      },
      {
        name: "Communication",
        pct: 22,
        color: SKILL_COLORS[2],
      },
      {
        name: "Behavioral",
        pct: hrShare,
        color: SKILL_COLORS[3],
      },
    ];
  }, [history]);

  const donutSegments = useMemo(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    const totalPct = skillBreakdown.reduce((s, item) => s + item.pct, 0);
    if (totalPct === 0) return [];

    return skillBreakdown.reduce((acc, item, index) => {
      const prevOffset = index === 0 ? 0 : acc[index - 1].nextOffset;
      const ratio = item.pct / totalPct;
      const dash = ratio * circumference;
      acc.push({
        ...item,
        radius,
        circumference,
        dashArray: `${dash} ${circumference - dash}`,
        dashOffset: -prevOffset,
        nextOffset: prevOffset + dash,
      });
      return acc;
    }, []);
  }, [skillBreakdown]);

  const visibleHistory = showAllHistory ? history : history.slice(0, 4);

  return (
    <div className="dashboard">
      {/* Top Bar */}
      <header className="dashboard-navbar">
        <button
          type="button"
          className="dashboard-brand"
          onClick={onBackHome}
          title="Back to Homepage"
        >
          <div className="dashboard-brand-icon">
            <Bot size={20} />
          </div>
          <span>
            AI <span className="dashboard-brand-accent">Interviewer</span>
          </span>
        </button>

        <div className="dashboard-nav-right">
          {onBackHome && (
            <button
              type="button"
              className="dashboard-home-btn"
              onClick={onBackHome}
            >
              <Home size={16} />
              <span>Home</span>
            </button>
          )}

          <div className="profile-menu-wrap">
            <button
              type="button"
              className="profile-pill"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
            >
              <span className="profile-avatar">{initials}</span>
              <span className="profile-name">{displayName}</span>
              <ChevronDown size={15} />
            </button>

            {menuOpen && (
              <div className="profile-dropdown">
                {profile?.email && (
                  <div className="profile-dropdown-meta">
                    <strong>{profile.name}</strong>
                    <span>{profile.email}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onStartInterview();
                  }}
                >
                  <PlayCircle size={15} />
                  <span>New Mock Interview</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    const el = document.getElementById("notification-settings");
                    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                >
                  <Bell size={15} />
                  <span>Notification Settings</span>
                </button>

                {onBackHome && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onBackHome();
                    }}
                  >
                    <Home size={15} />
                    <span>Back to Homepage</span>
                  </button>
                )}

                {onLogout && (
                  <button
                    type="button"
                    className="profile-logout-btn"
                    onClick={() => {
                      setMenuOpen(false);
                      onLogout();
                    }}
                  >
                    <LogOut size={15} />
                    <span>Logout</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="dashboard-content">
        {/* Header Row */}
        <section className="dashboard-header-row">
          <div>
            <h1 className="dashboard-title">Dashboard</h1>
            <p className="dashboard-greeting">
              Welcome back, <strong>{displayName}</strong> 👋
            </p>
            <p className="dashboard-subtitle">
              {profile?.email
                ? `Signed in as ${profile.email} • Your personal interview overview`
                : "Here's your interview preparation overview"}
            </p>
          </div>

          <button
            type="button"
            className="start-interview-btn"
            onClick={onStartInterview}
          >
            <span>Start New Interview</span>
            <ArrowRight size={18} />
          </button>
        </section>

        {error && (
          <div className="dashboard-error-banner" role="alert">
            <AlertCircle size={17} />
            <span>{error}</span>
            <button type="button" onClick={loadDashboard}>
              <RefreshCw size={14} />
              Retry
            </button>
          </div>
        )}

        {/* 4 KPI Cards Row */}
        <section className="kpi-grid" aria-label="Interview statistics">
          <article className="kpi-card">
            <div className="kpi-icon kpi-icon-purple">
              <BriefcaseBusiness size={20} />
            </div>
            <div className="kpi-meta">
              <span className="kpi-value">
                {loading ? "—" : metrics.total}
              </span>
              <span className="kpi-label">Mock Interviews</span>
            </div>
          </article>

          <article className="kpi-card">
            <div className="kpi-icon kpi-icon-violet">
              <Target size={20} />
            </div>
            <div className="kpi-meta">
              <span className="kpi-value">
                {loading ? "—" : metrics.avgOutOf10}
                {!loading && <small>/10</small>}
              </span>
              <span className="kpi-label">Avg Score</span>
            </div>
          </article>

          <article className="kpi-card">
            <div className="kpi-icon kpi-icon-rose">
              <Sparkles size={20} />
            </div>
            <div className="kpi-meta">
              <span className="kpi-value">
                {loading ? "—" : `${metrics.strengthsPct}%`}
              </span>
              <span className="kpi-label">Best Score</span>
            </div>
          </article>

          <article className="kpi-card">
            <div className="kpi-icon kpi-icon-indigo">
              <Clock size={20} />
            </div>
            <div className="kpi-meta">
              <span className="kpi-value">
                {loading ? "—" : `${metrics.hoursPracticed}h`}
              </span>
              <span className="kpi-label">Hours Practiced</span>
            </div>
          </article>
        </section>

        {/* Continue Your Learning Roadmap Card */}
        <section
          className="dash-roadmap-card"
          aria-label="Continue Your Learning Roadmap"
        >
          <div className="dash-roadmap-left">
            <div className="dash-roadmap-icon" aria-hidden="true">
              <Compass size={22} />
            </div>

            <div className="dash-roadmap-body">
              <div className="dash-roadmap-head">
                <h2>Continue Your Learning Roadmap</h2>
                {!roadmapState.loading && roadmapState.exists && (
                  <span className="dash-roadmap-pct">
                    {roadmapState.roadmap?.overallProgressPct ?? 0}%
                  </span>
                )}
              </div>

              {roadmapState.loading ? (
                <p className="dash-roadmap-desc">
                  Loading your personalized learning progress...
                </p>
              ) : roadmapState.exists ? (
                <>
                  <p className="dash-roadmap-desc">
                    Continue learning and improve your weak topics with AI-powered recommendations.
                  </p>

                  <div className="dash-roadmap-track" role="progressbar" aria-valuenow={roadmapState.roadmap?.overallProgressPct ?? 0} aria-valuemin={0} aria-valuemax={100}>
                    <div
                      className="dash-roadmap-fill"
                      style={{
                        width: `${roadmapState.roadmap?.overallProgressPct ?? 0}%`,
                      }}
                    />
                  </div>

                  <div className="dash-roadmap-meta">
                    <span>
                      Recommended Topic:{" "}
                      <strong>
                        {roadmapState.roadmap?.analysis?.nextTopic ||
                          roadmapState.roadmap?.topics?.find((t) => t.status !== "completed")?.name ||
                          "Review Completed Topics"}
                      </strong>
                    </span>
                    <span>•</span>
                    <span>
                      Completed Topics:{" "}
                      <strong>
                        {roadmapState.roadmap?.completedCount ?? 0}
                        {Array.isArray(roadmapState.roadmap?.topics)
                          ? ` / ${roadmapState.roadmap.topics.length}`
                          : ""}
                      </strong>
                    </span>
                  </div>
                </>
              ) : (
                <p className="dash-roadmap-desc">
                  Your personalized learning roadmap is waiting.
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            className="dash-roadmap-btn"
            disabled={roadmapState.loading || !onOpenRoadmap}
            onClick={() => onOpenRoadmap(Boolean(roadmapState.exists))}
          >
            <span>
              {roadmapState.exists
                ? "Continue Learning"
                : "Generate My Roadmap"}
            </span>
            <ArrowRight size={16} />
          </button>
        </section>

        {/* Middle Analytics Row */}
        <section className="analytics-grid">
          <article className="analytics-card performance-card">
            <div className="card-header-row">
              <div>
                <h2>Performance Overview</h2>
                <span className="sample-note">
                  {history.length > 0
                    ? "Live score trajectory from your completed sessions"
                    : "Complete a session to plot your live score trajectory"}
                </span>
              </div>

              {history.length > 0 && (
                <button
                  type="button"
                  className="card-action-link"
                  onClick={() => {
                    setShowAllHistory(true);
                    document
                      .getElementById("recent-interviews")
                      ?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  View all
                </button>
              )}
            </div>

            {loading ? (
              <div className="chart-placeholder">Loading performance data...</div>
            ) : history.length === 0 ? (
              <div className="chart-placeholder">
                No sessions recorded yet. Start your first interview to see your
                score progression.
              </div>
            ) : (
              <div className="line-chart-container">
                <svg
                  viewBox="0 0 560 235"
                  className="line-chart-svg"
                  role="img"
                  aria-label="Interview score performance trend"
                >
                  <defs>
                    <linearGradient id="perfStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#a855f7" />
                      <stop offset="100%" stopColor="#c084fc" />
                    </linearGradient>
                    <linearGradient id="perfArea" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#9333ea" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#9333ea" stopOpacity="0" />
                    </linearGradient>
                  </defs>

                  {[0, 2, 4, 6, 8, 10].map((tick) => {
                    const y = 20 + ((10 - tick) / 10) * 170;
                    return (
                      <g key={tick}>
                        <line
                          x1="34"
                          y1={y}
                          x2="526"
                          y2={y}
                          className="chart-grid-line"
                        />
                        <text x="10" y={y + 4} className="chart-axis-text">
                          {tick}
                        </text>
                      </g>
                    );
                  })}

                  <path d={chart.areaPath} fill="url(#perfArea)" />
                  <path
                    d={chart.linePath}
                    fill="none"
                    stroke="url(#perfStroke)"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />

                  {chart.coords.map((pt, idx) => (
                    <g
                      key={`${pt.label}-${idx}`}
                      onMouseEnter={() => setHoveredPoint(idx)}
                      onMouseLeave={() => setHoveredPoint(null)}
                      className="chart-point-group"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={hoveredPoint === idx ? 6 : 4}
                        className="chart-dot"
                      />
                      <text
                        x={pt.x}
                        y="218"
                        textAnchor="middle"
                        className="chart-x-label"
                      >
                        {pt.label}
                      </text>
                      {hoveredPoint === idx && (
                        <g transform={`translate(${pt.x}, ${Math.max(18, pt.y - 16)})`}>
                          <rect
                            x="-24"
                            y="-16"
                            width="48"
                            height="22"
                            rx="6"
                            className="chart-tooltip-bg"
                          />
                          <text
                            x="0"
                            y="-1"
                            textAnchor="middle"
                            className="chart-tooltip-text"
                          >
                            {pt.score10}/10
                          </text>
                        </g>
                      )}
                    </g>
                  ))}
                </svg>
              </div>
            )}
          </article>

          <article className="analytics-card skills-card">
            <div className="card-header-row">
              <h2>Top Skills</h2>
              <span className="skills-pill">Focus Mix</span>
            </div>

            <div className="donut-layout">
              <div className="donut-svg-wrap">
                <svg viewBox="0 0 150 150" className="donut-svg">
                  <circle
                    cx="75"
                    cy="75"
                    r="56"
                    fill="none"
                    stroke="rgba(255,255,255,0.06)"
                    strokeWidth="18"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.name}
                      cx="75"
                      cy="75"
                      r={seg.radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="18"
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      transform="rotate(-90 75 75)"
                      strokeLinecap="butt"
                    />
                  ))}
                </svg>
                <div className="donut-center">
                  <strong>{loading ? "—" : metrics.avgOutOf10}</strong>
                  <span>Avg / 10</span>
                </div>
              </div>

              <ul className="skills-legend">
                {skillBreakdown.map((item) => (
                  <li key={item.name}>
                    <span
                      className="legend-dot"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="legend-name">{item.name}</span>
                    <span className="legend-pct">{item.pct}%</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        </section>

        {/* Resume Manager Card */}
        <section className="analytics-card dash-resume-card">
          <div className="card-header-row">
            <div>
              <h2>My Resume</h2>
              <span className="sample-note">
                Upload a PDF resume (max 5 MB) for personalized interview questions
              </span>
            </div>

            <div className="dash-resume-actions">
              <label className="dash-upload-btn">
                <Upload size={14} />
                <span>{selectedResumeFile ? "Change PDF" : "Select PDF"}</span>
                <input
                  ref={resumeInputRef}
                  type="file"
                  accept=".pdf,application/pdf"
                  disabled={resumeBusy}
                  onChange={handleResumeSelect}
                  hidden
                />
              </label>

              {resume && (
                <button
                  type="button"
                  className="recent-delete-btn"
                  aria-label="Delete uploaded resume"
                  disabled={resumeBusy}
                  onClick={handleResumeDelete}
                >
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          </div>

          {selectedResumeFile && (
            <div className="dash-selected-file">
              <div className="dash-resume-file">
                <FileText size={18} />
                <strong>{selectedResumeFile.name}</strong>
                <span>
                  {Math.max(1, Math.round(selectedResumeFile.size / 1024))} KB •
                  Ready to upload
                </span>
              </div>

              <div className="dash-resume-actions">
                <button
                  type="button"
                  className="dash-upload-confirm-btn"
                  disabled={resumeBusy}
                  onClick={handleResumeUpload}
                >
                  <Upload size={14} />
                  <span>{resumeBusy ? "Uploading..." : "Upload PDF"}</span>
                </button>

                <button
                  type="button"
                  className="recent-delete-btn"
                  aria-label="Clear selected PDF"
                  disabled={resumeBusy}
                  onClick={handleClearSelectedResume}
                >
                  <X size={15} />
                </button>
              </div>
            </div>
          )}

          {resumeSuccess && (
            <div className="dash-success-banner" role="status">
              <CheckCircle size={16} />
              <span>{resumeSuccess}</span>
            </div>
          )}

          {resumeError && (
            <div className="dashboard-error-banner" role="alert">
              <AlertCircle size={16} />
              <span>{resumeError}</span>
            </div>
          )}

          {resume ? (
            <div className="dash-resume-summary">
              <div className="dash-resume-file">
                <FileText size={18} />
                <strong>{resume.fileName}</strong>
                <span>
                  {resume.skills?.length || 0} skills •{" "}
                  {resume.education?.length || 0} education •{" "}
                  {resume.projects?.length || 0} projects •{" "}
                  {resume.experience?.length || 0} experience
                </span>
              </div>

              {resume.skills?.length > 0 && (
                <div className="dash-resume-skills">
                  {resume.skills.map((skill) => (
                    <span key={skill} className="dash-skill-tag">
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            !selectedResumeFile && (
              <div className="dash-resume-empty">
                Select a fresh PDF resume above to analyze skills, education, and
                projects.
              </div>
            )
          )}
        </section>

        {/* Recent Interviews Card */}
        <section className="analytics-card recent-card" id="recent-interviews">
          <div className="card-header-row">
            <h2>Recent Interviews</h2>
            {history.length > 4 && (
              <button
                type="button"
                className="card-action-link"
                onClick={() => setShowAllHistory((prev) => !prev)}
              >
                {showAllHistory ? "Show less" : "View all"}
              </button>
            )}
          </div>

          {loading ? (
            <div className="chart-placeholder">Loading interview history...</div>
          ) : history.length === 0 ? (
            <div className="recent-empty">
              <div className="recent-empty-icon">
                <Trophy size={26} />
              </div>
              <div>
                <h3>No completed interviews yet</h3>
                <p>
                  Launch your first AI mock interview to save your answers,
                  scores, and history in your account.
                </p>
              </div>
              <button
                type="button"
                className="recent-start-btn"
                onClick={onStartInterview}
              >
                <span>Start First Interview</span>
                <ArrowRight size={16} />
              </button>
            </div>
          ) : (
            <div className="recent-list">
              {visibleHistory.map((item) => (
                <div className="recent-row" key={item.id}>
                  <div className="recent-row-left">
                    <div className="recent-row-icon">
                      <FileText size={18} />
                    </div>
                    <div className="recent-row-info">
                      <h3>{item.role || "Software Developer"} Interview</h3>
                      <span className="recent-row-meta">
                        {item.type || "Technical"} •{" "}
                        {item.difficulty || "Medium"} •{" "}
                        {item.totalQuestions || 5} Qs
                        {item.interviewMode === "assessment"
                          ? ` • 3-Stage Assessment (${item.codingLanguage || "js"})`
                          : item.interviewMode === "voice"
                          ? " • Voice"
                          : item.interviewMode === "coding"
                          ? ` • Coding (${item.codingLanguage || "js"})`
                          : ""}
                      </span>
                    </div>
                  </div>

                  <div className="recent-row-date">
                    {formatDateLabel(item.date)}
                  </div>

                  <div className="recent-row-actions">
                    <div className="recent-row-score">
                      <span>{(Number(item.score ?? 0) / 10).toFixed(1)}</span>
                      <small>{item.score ?? 0}%</small>
                    </div>

                    <button
                      type="button"
                      className="recent-view-btn"
                      aria-label={`View ${item.role} details`}
                      onClick={() => setSelectedInterview(item)}
                    >
                      <Eye size={15} />
                    </button>

                    {onViewReport && (
                      <button
                        type="button"
                        className="recent-view-btn"
                        aria-label={`View full report for ${item.role}`}
                        title="View Report & Download PDF"
                        style={{
                          width: "auto",
                          padding: "0 10px",
                          gap: 5,
                          fontSize: 12,
                          fontWeight: 600,
                          color: "#d8b4fe",
                          borderColor: "rgba(167, 139, 250, 0.45)",
                        }}
                        onClick={() => onViewReport(item.id)}
                      >
                        <FileText size={13} />
                        <span>View Report</span>
                      </button>
                    )}

                    <button
                      type="button"
                      className="recent-delete-btn"
                      aria-label={`Delete ${item.role} interview`}
                      disabled={deletingId === item.id}
                      onClick={() => handleDelete(item.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <NotificationSettings onAuthExpired={onLogout} />
      </main>

      {/* Interview Details Modal */}
      {selectedInterview && (
        <div
          className="dash-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedInterview(null)}
        >
          <div className="dash-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="dash-modal-close"
              aria-label="Close details"
              onClick={() => setSelectedInterview(null)}
            >
              <X size={18} />
            </button>

            <span className="skills-pill">
              {selectedInterview.type} • {selectedInterview.difficulty}
            </span>
            <h2>{selectedInterview.role} Interview</h2>
            <p className="dash-modal-sub">
              {formatDateLabel(selectedInterview.date)} • Score:{" "}
              <strong>{selectedInterview.score}%</strong> (
              {selectedInterview.performance})
              {Number(selectedInterview.totalDurationSeconds) > 0 && (
                <>
                  {" "}
                  • Duration:{" "}
                  <strong>
                    {selectedInterview.totalDurationSeconds < 60
                      ? `${selectedInterview.totalDurationSeconds}s`
                      : `${Math.floor(selectedInterview.totalDurationSeconds / 60)}m ${
                          selectedInterview.totalDurationSeconds % 60
                        }s`}
                  </strong>
                </>
              )}
            </p>

            {selectedInterview.stageReport && (
              <div className="dash-modal-stage-grid">
                <div className="dash-stage-chip">
                  <small>Stage 1 • MCQ</small>
                  <strong>{selectedInterview.stageReport.mcq?.score ?? 0}%</strong>
                  <span>
                    {selectedInterview.stageReport.mcq?.correctCount ?? 0}/
                    {selectedInterview.stageReport.mcq?.totalQuestions ?? 0} correct
                  </span>
                </div>
                <div className="dash-stage-chip">
                  <small>Stage 2 • Coding</small>
                  <strong>{selectedInterview.stageReport.coding?.score ?? 0}%</strong>
                  <span>
                    {selectedInterview.stageReport.coding?.passedTests ?? 0}/
                    {selectedInterview.stageReport.coding?.totalTests ?? 0} tests
                  </span>
                </div>
                <div className="dash-stage-chip">
                  <small>Stage 3 • Voice &amp; Written</small>
                  <strong>
                    {selectedInterview.stageReport.voiceWritten?.score ?? 0}%
                  </strong>
                  <span>
                    {selectedInterview.stageReport.voiceWritten?.answeredCount ?? 0}/
                    {selectedInterview.stageReport.voiceWritten?.totalQuestions ?? 0} answered
                  </span>
                </div>
              </div>
            )}

            {selectedInterview.aiFeedback?.summary && (
              <div className="dash-modal-ai-box">
                <strong>AI Summary</strong>
                <p>{selectedInterview.aiFeedback.summary}</p>
              </div>
            )}

            <div className="dash-modal-responses">
              {(selectedInterview.responses || []).length === 0 ? (
                <p className="dash-resume-empty">
                  No individual question details saved for this session.
                </p>
              ) : (
                selectedInterview.responses.map((resp, idx) => (
                  <div className="dash-resp-card" key={idx}>
                    <div className="dash-resp-head">
                      <span>
                        {resp.questionTitle
                          ? `Problem ${idx + 1}: ${resp.questionTitle}`
                          : `Question ${idx + 1}`}
                        {resp.language ? ` • ${resp.language}` : ""}
                        {Number(resp.totalTests) > 0
                          ? ` • ${resp.passedTests || 0}/${resp.totalTests} tests`
                          : ""}
                        {Number(resp.timeTakenSeconds) > 0
                          ? ` • ${resp.timeTakenSeconds}s`
                          : ""}
                      </span>
                      <strong>{resp.score}/100</strong>
                    </div>
                    <h4>{resp.question}</h4>
                    <p className="dash-resp-answer">
                      <strong>
                        {resp.submittedCode ? "Submitted Code:" : "Your Answer:"}
                      </strong>{" "}
                      {resp.submittedCode || resp.answer || "No answer provided."}
                    </p>
                    {resp.feedback && (
                      <p className="dash-resp-feedback">
                        <CheckCircle size={14} />
                        <span>{resp.feedback}</span>
                      </p>
                    )}
                    {resp.improvedAnswer && (
                      <p className="dash-resp-improved">
                        <strong>Improved Answer:</strong> {resp.improvedAnswer}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
