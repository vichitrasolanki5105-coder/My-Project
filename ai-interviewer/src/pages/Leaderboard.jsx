import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Brain,
  Code2,
  Crown,
  Flame,
  LayoutDashboard,
  ListChecks,
  Loader2,
  Medal,
  Minus,
  TrendingDown,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
import { getLeaderboardApi } from "../utils/api";
import "./Leaderboard.css";

const CATEGORIES = [
  { id: "global", label: "Global", icon: Trophy },
  { id: "weekly", label: "Weekly", icon: Flame },
  { id: "monthly", label: "Monthly", icon: Award },
  { id: "mcq", label: "MCQ", icon: ListChecks },
  { id: "coding", label: "Coding", icon: Code2 },
];

function TrendIndicator({ trend }) {
  if (!trend || trend.direction === "flat") {
    return (
      <span className="lb-trend flat">
        <Minus size={13} />
        <span>{trend?.label || "Steady"}</span>
      </span>
    );
  }
  if (trend.direction === "up") {
    return (
      <span className="lb-trend up">
        <TrendingUp size={13} />
        <span>{trend.label}</span>
      </span>
    );
  }
  return (
    <span className="lb-trend down">
      <TrendingDown size={13} />
      <span>{trend.label}</span>
    </span>
  );
}

export default function Leaderboard({
  user,
  onBackHome,
  onOpenDashboard,
  onStartInterview,
  onOpenPractice,
  onAuthExpired,
}) {
  const [category, setCategory] = useState("global");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getLeaderboardApi(category)
      .then((res) => {
        if (!active) return;
        setData(res);
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 401 && onAuthExpired) {
          onAuthExpired();
          return;
        }
        setError(err?.message || "Failed to load leaderboard rankings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, onAuthExpired]);

  const handleCategorySelect = (nextCat) => {
    if (nextCat === category) return;
    setLoading(true);
    setError("");
    setCategory(nextCat);
  };

  const topThree = Array.isArray(data?.topThree) ? data.topThree : [];
  const rankings = Array.isArray(data?.rankings) ? data.rankings : [];
  const myRanking = data?.myRanking || null;

  return (
    <div className="lb-page">
      <div className="lb-shell">
        <header className="lb-topbar">
          <button type="button" className="lb-brand-btn" onClick={onBackHome}>
            <Brain size={21} />
            <span>InterviewAI</span>
          </button>

          <nav className="lb-nav" aria-label="Leaderboard Navigation">
            <button type="button" onClick={onBackHome}>Home</button>
            {onOpenPractice && (
              <button type="button" onClick={onOpenPractice}>Practice</button>
            )}
            <button type="button" onClick={onStartInterview}>Mock Interview</button>
            <button type="button" className="active">Leaderboard</button>
            <button type="button" onClick={onOpenDashboard}>
              <LayoutDashboard size={14} /> Dashboard
            </button>
          </nav>

          <button type="button" className="lb-back-btn" onClick={onBackHome}>
            <ArrowLeft size={15} />
            <span>Back</span>
          </button>
        </header>

        <section className="lb-hero">
          <span className="lb-kicker">
            <Trophy size={13} />
            PERFORMANCE RANKINGS
          </span>
          <h1>InterviewAI Leaderboard</h1>
          <p>
            Rankings are calculated exclusively from genuine completed interviews. Private data such as email addresses, resumes, and answers are never exposed.
          </p>
          {data?.tieBreakRule && (
            <small className="lb-tiebreak">{data.tieBreakRule}</small>
          )}
        </section>

        {/* Category Filter Tabs */}
        <div className="lb-tabs" role="tablist" aria-label="Leaderboard Categories">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`lb-tab-btn ${active ? "active" : ""}`}
                onClick={() => handleCategorySelect(cat.id)}
              >
                <Icon size={15} />
                <span>{cat.label} Leaderboard</span>
              </button>
            );
          })}
        </div>

        {/* My Ranking Summary Card */}
        <section className="lb-my-card" aria-label="My Ranking">
          <div className="lb-my-head">
            <div>
              <span className="lb-my-kicker">MY RANKING</span>
              <h2>{user?.name || "Your Standing"}</h2>
            </div>
            {myRanking ? (
              <div className="lb-my-rank-badge">
                #{myRanking.rank}
                <span>of {data?.totalParticipants || 0}</span>
              </div>
            ) : (
              <span className="lb-unranked-pill">Unranked</span>
            )}
          </div>

          {myRanking ? (
            <div className="lb-my-metrics">
              <div className="lb-metric">
                <small>Average Score</small>
                <strong>{myRanking.averageScore}%</strong>
              </div>
              <div className="lb-metric">
                <small>Completed Interviews</small>
                <strong>{myRanking.completedInterviews}</strong>
              </div>
              <div className="lb-metric">
                <small>Best Score</small>
                <strong>{myRanking.bestScore}%</strong>
              </div>
              <div className="lb-metric">
                <small>Performance Trend</small>
                <TrendIndicator trend={myRanking.trend} />
              </div>
            </div>
          ) : (
            <div className="lb-my-empty">
              <p>
                You do not have any completed interviews in the{" "}
                <strong>{category}</strong> category yet. Complete an interview to appear on the leaderboard!
              </p>
              <button
                type="button"
                className="lb-cta-btn"
                onClick={onStartInterview}
              >
                Start Mock Interview
              </button>
            </div>
          )}
        </section>

        {error && (
          <div className="lb-error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="lb-loading-state" role="status">
            <Loader2 size={24} className="lb-spin" />
            <span>Calculating real-time rankings from completed interviews...</span>
          </div>
        ) : rankings.length === 0 ? (
          <div className="lb-empty-board">
            <Users size={28} />
            <h3>No Rankings Yet</h3>
            <p>
              No completed interviews have been recorded for the{" "}
              <strong>{category}</strong> leaderboard yet.
            </p>
            <button
              type="button"
              className="lb-cta-btn"
              onClick={onStartInterview}
            >
              Take the First Interview
            </button>
          </div>
        ) : (
          <>
            {/* Top 3 Performers Podium */}
            <section className="lb-podium-grid" aria-label="Top 3 Performers">
              {topThree.map((entry) => {
                const badgeClass =
                  entry.rank === 1
                    ? "gold"
                    : entry.rank === 2
                    ? "silver"
                    : "bronze";
                return (
                  <div
                    key={entry.rank}
                    className={`lb-podium-card ${badgeClass} ${
                      entry.isCurrentUser ? "is-me" : ""
                    }`}
                  >
                    <div className="lb-podium-crown">
                      {entry.rank === 1 ? (
                        <Crown size={20} />
                      ) : (
                        <Medal size={18} />
                      )}
                      <span>Rank #{entry.rank}</span>
                    </div>

                    <div className="lb-avatar lg">{entry.initials}</div>
                    <h3>{entry.displayName}</h3>
                    {entry.isCurrentUser && (
                      <span className="lb-you-tag">You</span>
                    )}

                    <div className="lb-podium-score">
                      <strong>{entry.averageScore}%</strong>
                      <span>avg score</span>
                    </div>

                    <div className="lb-podium-stats">
                      <span>{entry.completedInterviews} interviews</span>
                      <span>•</span>
                      <span>{entry.totalScore} pts</span>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Complete User Ranking Table */}
            <section className="lb-table-card" aria-label="Full Ranking List">
              <div className="lb-table-head">
                <h2>
                  <Trophy size={17} /> All Rankings ({data?.totalParticipants || 0})
                </h2>
              </div>

              <div className="lb-table-scroll">
                <table className="lb-table">
                  <thead>
                    <tr>
                      <th>Rank</th>
                      <th>Candidate</th>
                      <th>Avg Score</th>
                      <th>Total Score</th>
                      <th>Completed</th>
                      <th>Best</th>
                      <th>Trend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rankings.map((entry) => (
                      <tr
                        key={`${entry.rank}-${entry.displayName}`}
                        className={entry.isCurrentUser ? "row-me" : ""}
                      >
                        <td className="rank-cell">#{entry.rank}</td>
                        <td>
                          <div className="lb-candidate-cell">
                            <span className="lb-avatar sm">{entry.initials}</span>
                            <strong>{entry.displayName}</strong>
                            {entry.isCurrentUser && (
                              <span className="lb-you-tag">You</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="lb-avg-pill">
                            {entry.averageScore}%
                          </span>
                        </td>
                        <td>{entry.totalScore}</td>
                        <td>{entry.completedInterviews}</td>
                        <td>{entry.bestScore}%</td>
                        <td>
                          <TrendIndicator trend={entry.trend} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
