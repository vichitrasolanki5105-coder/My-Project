import { useState, useEffect, useMemo, useCallback } from "react";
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
} from "lucide-react";

import {
  getDashboardHistory,
  deleteInterviewHistory,
} from "../utils/interviewHistory";
import "./Dashboard.css";

const SKILL_COLORS = ["#7c3aed", "#38bdf8", "#10b981", "#f59e0b"];

/**
 * Formats a user display name cleanly (capitalized first word).
 */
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

/**
 * Builds SVG smooth line + area path coordinates from trend data (0..10 scale).
 */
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
  onBackHome,
  onLogout,
}) {
  const [profile, setProfile] = useState(user || null);
  const [history, setHistory] = useState([]);
  const [serverStats, setServerStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);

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

    return () => {
      active = false;
    };
  }, [applyDashboardPayload, onLogout]);

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      await deleteInterviewHistory(id);
      setHistory((prev) => prev.filter((item) => item.id !== id));
      await loadDashboard();
    } catch (err) {
      setError(err.message || "Unable to delete interview.");
    } finally {
      setDeletingId(null);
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

        {/* Middle Analytics Row: Performance Line Chart + Top Skills Donut */}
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
      </main>
    </div>
  );
}
