import { useEffect, useState } from "react";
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
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import {
  getAdminGrowthAnalyticsApi,
  getAdminRecentActivityApi,
} from "../utils/api";

const RANGE_OPTIONS = [
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "90d", label: "Last 90 Days" },
  { key: "12m", label: "Last 12 Months" },
];

const PIE_COLORS = [
  "#8b5cf6",
  "#38bdf8",
  "#10b981",
  "#f59e0b",
  "#f43f5e",
  "#6366f1",
  "#14b8a6",
  "#a855f7",
];

function fmtDate(d) {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function AdminGrowthAnalytics() {
  const [range, setRange] = useState("30d");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Recent Activity Table state
  const [activities, setActivities] = useState([]);
  const [actLoading, setActLoading] = useState(true);
  const [actPage, setActPage] = useState(1);
  const [actPagination, setActPagination] = useState({
    page: 1,
    totalPages: 1,
    total: 0,
  });
  const [actSearch, setActSearch] = useState("");
  const [actType, setActType] = useState("");
  const [actFromDate, setActFromDate] = useState("");
  const [actToDate, setActToDate] = useState("");

  useEffect(() => {
    let active = true;
    getAdminGrowthAnalyticsApi(range)
      .then((res) => {
        if (!active) return;
        setAnalytics(res);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || "Failed to load growth analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range]);

  useEffect(() => {
    let active = true;
    getAdminRecentActivityApi({
      page: actPage,
      limit: 10,
      search: actSearch,
      type: actType,
      fromDate: actFromDate,
      toDate: actToDate,
    })
      .then((res) => {
        if (!active) return;
        setActivities(res?.activities || []);
        setActPagination(
          res?.pagination || { page: 1, totalPages: 1, total: 0 }
        );
      })
      .catch(() => {
        if (!active) return;
        setActivities([]);
      })
      .finally(() => {
        if (active) setActLoading(false);
      });
    return () => {
      active = false;
    };
  }, [actPage, actSearch, actType, actFromDate, actToDate]);

  const handleRangeChange = (nextKey) => {
    if (nextKey === range) return;
    setLoading(true);
    setError("");
    setRange(nextKey);
  };

  const handleRefresh = () => {
    setLoading(true);
    setActLoading(true);
    setError("");
    getAdminGrowthAnalyticsApi(range)
      .then((res) => setAnalytics(res))
      .catch((err) => setError(err?.message || "Failed to refresh analytics."))
      .finally(() => setLoading(false));
    getAdminRecentActivityApi({
      page: actPage,
      limit: 10,
      search: actSearch,
      type: actType,
      fromDate: actFromDate,
      toDate: actToDate,
    })
      .then((res) => {
        setActivities(res?.activities || []);
        setActPagination(
          res?.pagination || { page: 1, totalPages: 1, total: 0 }
        );
      })
      .finally(() => setActLoading(false));
  };

  const s = analytics?.summary || {};
  const interviewParticipationData = analytics
    ? [
        { name: "MCQ", count: analytics.interviewAnalytics?.mcqParticipation || 0 },
        {
          name: "Coding",
          count: analytics.interviewAnalytics?.codingParticipation || 0,
        },
        {
          name: "Written / Voice",
          count: analytics.interviewAnalytics?.writtenParticipation || 0,
        },
      ]
    : [];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Range Filters Bar */}
      <div className="adm-card">
        <div className="adm-toolbar">
          <div>
            <h2>User Activity &amp; Growth Analytics</h2>
            <small style={{ color: "#94a3b8" }}>
              Live platform metrics powered by MongoDB aggregation pipelines.
            </small>
          </div>
          <div className="adm-actions">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                className={`adm-btn sm ${
                  range === opt.key ? "primary" : "secondary"
                }`}
                onClick={() => handleRangeChange(opt.key)}
              >
                {opt.label}
              </button>
            ))}
            <button
              type="button"
              className="adm-btn secondary sm"
              onClick={handleRefresh}
            >
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="adm-toast error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="adm-loading" role="status">
          <Loader2 size={20} className="adm-spin" />
          <span>Aggregating live MongoDB analytics...</span>
        </div>
      ) : (
        analytics && (
          <>
            {/* 9 Core KPI Cards */}
            <div className="adm-kpi-grid">
              <div className="adm-kpi-card">
                <small>Total Registered Users</small>
                <strong>{s.totalUsers ?? 0}</strong>
                <span>+{s.newUsersThisMonth ?? 0} in last 30 days</span>
              </div>
              <div className="adm-kpi-card">
                <small>Total Active Users</small>
                <strong>{s.totalActiveUsers ?? 0}</strong>
                <span>
                  DAU {s.dailyActiveUsers ?? 0} • WAU {s.weeklyActiveUsers ?? 0} • MAU{" "}
                  {s.monthlyActiveUsers ?? 0}
                </span>
              </div>
              <div className="adm-kpi-card">
                <small>New Users Today</small>
                <strong>{s.newUsersToday ?? 0}</strong>
                <span>
                  Week: {s.newUsersThisWeek ?? 0} • Month: {s.newUsersThisMonth ?? 0}
                </span>
              </div>
              <div className="adm-kpi-card">
                <small>Total Mock Interviews</small>
                <strong>{s.totalMockInterviews ?? 0}</strong>
                <span>Completed: {s.totalCompletedInterviews ?? 0}</span>
              </div>
              <div className="adm-kpi-card">
                <small>Average Interview Score</small>
                <strong>{s.avgInterviewScore ?? 0}%</strong>
                <span>
                  Users completed: {s.usersWithCompletedInterviews ?? 0}
                </span>
              </div>
              <div className="adm-kpi-card">
                <small>Total Practice Sessions</small>
                <strong>{s.totalPracticeSessions ?? 0}</strong>
                <span>Avg Practice Score: {s.avgPracticeScore ?? 0}%</span>
              </div>
              <div className="adm-kpi-card">
                <small>Regular Practice Users</small>
                <strong>{s.regularPracticeUsers ?? 0}</strong>
                <span>2+ completed practice sessions</span>
              </div>
              <div className="adm-kpi-card">
                <small>New Users This Week</small>
                <strong>{s.newUsersThisWeek ?? 0}</strong>
                <span>Last 7 days</span>
              </div>
            </div>

            {/* Chart Row 1: User Growth Line Chart & Daily Activity Bar Chart */}
            <div className="adm-grid-2">
              <section className="adm-card">
                <h2>User Growth &amp; New Registrations</h2>
                <div style={{ width: "100%", height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.registrations || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          background: "#0d1220",
                          border: "1px solid #2b234d",
                          borderRadius: 8,
                        }}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="cumulative"
                        name="Total Users"
                        stroke="#a855f7"
                        strokeWidth={2.5}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="count"
                        name="New Registrations"
                        stroke="#38bdf8"
                        strokeWidth={2}
                        dot={{ r: 2 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="adm-card">
                <h2>Daily Activity Breakdown</h2>
                <div style={{ width: "100%", height: 280 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.dailyActivity || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          background: "#0d1220",
                          border: "1px solid #2b234d",
                          borderRadius: 8,
                        }}
                      />
                      <Legend />
                      <Bar
                        dataKey="activeUsers"
                        name="Active Users"
                        fill="#8b5cf6"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="interviews"
                        name="Interviews"
                        fill="#10b981"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="practiceSessions"
                        name="Practice"
                        fill="#38bdf8"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            </div>

            {/* Chart Row 2: Interview Participation & Practice Subject Pie */}
            <div className="adm-grid-2">
              <section className="adm-card">
                <h2>Interview Activity &amp; Participation</h2>
                <div style={{ width: "100%", height: 260 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={interviewParticipationData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          background: "#0d1220",
                          border: "1px solid #2b234d",
                          borderRadius: 8,
                        }}
                      />
                      <Bar
                        dataKey="count"
                        name="Participations"
                        fill="#9333ea"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="adm-card">
                <h2>Practice Subject Distribution</h2>
                {(analytics.practiceAnalytics?.popularSubjects || []).length === 0 ? (
                  <p style={{ color: "#94a3b8", fontSize: 13.5 }}>
                    No practice session data recorded yet.
                  </p>
                ) : (
                  <div style={{ width: "100%", height: 260 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics.practiceAnalytics.popularSubjects}
                          dataKey="count"
                          nameKey="subject"
                          cx="50%"
                          cy="50%"
                          outerRadius={88}
                          label
                        >
                          {analytics.practiceAnalytics.popularSubjects.map(
                            (entry, idx) => (
                              <Cell
                                key={entry.subject}
                                fill={PIE_COLORS[idx % PIE_COLORS.length]}
                              />
                            )
                          )}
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
              </section>
            </div>

            {/* Chart Row 3: Monthly Performance & Top Categories / Languages */}
            <div className="adm-grid-2">
              <section className="adm-card">
                <h2>Monthly Performance Trend (12 Months)</h2>
                <div style={{ width: "100%", height: 260 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={analytics.monthlyPerformance || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                      <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          background: "#0d1220",
                          border: "1px solid #2b234d",
                          borderRadius: 8,
                        }}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="avgScore"
                        name="Avg Score (%)"
                        stroke="#10b981"
                        strokeWidth={2.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </section>

              <section className="adm-card">
                <h2>Most Attempted Categories &amp; Languages</h2>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Category / Role</th>
                        <th>Interviews</th>
                        <th>Avg Score</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(analytics.interviewAnalytics?.topCategories || []).length ===
                      0 ? (
                        <tr>
                          <td colSpan={3}>No interviews recorded yet.</td>
                        </tr>
                      ) : (
                        analytics.interviewAnalytics.topCategories.map((c) => (
                          <tr key={c.category}>
                            <td>{c.category}</td>
                            <td>{c.count}</td>
                            <td>
                              <span className="adm-badge green">{c.avgScore}%</span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {(analytics.practiceAnalytics?.difficultyDistribution || []).length >
                  0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {analytics.practiceAnalytics.difficultyDistribution.map((d) => (
                      <span key={d.difficulty} className="adm-badge purple">
                        {d.difficulty}: {d.count}
                      </span>
                    ))}
                    {(analytics.practiceAnalytics?.popularLanguages || []).map(
                      (l) => (
                        <span key={l.language} className="adm-badge blue">
                          {l.language}: {l.count}
                        </span>
                      )
                    )}
                  </div>
                )}
              </section>
            </div>

            {/* Recently Registered & Recently Active Users */}
            <div className="adm-grid-2">
              <section className="adm-card">
                <h2>Recently Registered Users</h2>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Status</th>
                        <th>Joined</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(analytics.recentRegisteredUsers || []).map((u) => (
                        <tr key={u.id}>
                          <td>{u.name}</td>
                          <td>
                            <span
                              className={`adm-badge ${u.isActive ? "green" : "red"}`}
                            >
                              {u.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td>{fmtDate(u.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="adm-card">
                <h2>Recently Active Users</h2>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Interviews</th>
                        <th>Practice</th>
                        <th>Last Active</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(analytics.recentActiveUsers || []).length === 0 ? (
                        <tr>
                          <td colSpan={4}>No activity recorded yet.</td>
                        </tr>
                      ) : (
                        analytics.recentActiveUsers.map((u) => (
                          <tr key={u.id}>
                            <td>{u.name}</td>
                            <td>{u.interviews}</td>
                            <td>{u.practiceCount}</td>
                            <td>{fmtDate(u.lastActive)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </>
        )
      )}

      {/* Recent Activity Table */}
      <section className="adm-card">
        <div className="adm-toolbar">
          <h2>Recent Activity Table</h2>
          <div className="adm-filters">
            <input
              className="adm-input"
              placeholder="Search user or subject..."
              value={actSearch}
              onChange={(e) => {
                setActLoading(true);
                setActSearch(e.target.value);
                setActPage(1);
              }}
            />
            <select
              className="adm-select"
              value={actType}
              onChange={(e) => {
                setActLoading(true);
                setActType(e.target.value);
                setActPage(1);
              }}
            >
              <option value="">All Activity Types</option>
              <option value="registration">Registration</option>
              <option value="interview">Interview</option>
              <option value="practice">Practice</option>
              <option value="roadmap">Roadmap</option>
            </select>
            <input
              type="date"
              className="adm-input"
              value={actFromDate}
              onChange={(e) => {
                setActLoading(true);
                setActFromDate(e.target.value);
                setActPage(1);
              }}
            />
            <input
              type="date"
              className="adm-input"
              value={actToDate}
              onChange={(e) => {
                setActLoading(true);
                setActToDate(e.target.value);
                setActPage(1);
              }}
            />
          </div>
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>User Name</th>
                <th>Activity Type</th>
                <th>Activity Date</th>
                <th>Subject / Interview</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {actLoading ? (
                <tr>
                  <td colSpan={5}>Loading activity records...</td>
                </tr>
              ) : activities.length === 0 ? (
                <tr>
                  <td colSpan={5}>No matching activity records found.</td>
                </tr>
              ) : (
                activities.map((item) => (
                  <tr key={item.id}>
                    <td>{item.userName}</td>
                    <td>
                      <span
                        className={`adm-badge ${
                          item.activityType === "Interview"
                            ? "green"
                            : item.activityType === "Practice"
                            ? "blue"
                            : item.activityType === "Roadmap"
                            ? "purple"
                            : "amber"
                        }`}
                      >
                        {item.activityType}
                      </span>
                    </td>
                    <td>{fmtDate(item.date)}</td>
                    <td>{item.subject}</td>
                    <td>{item.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="adm-pagination">
          <span>
            Page {actPagination.page} of {actPagination.totalPages} (
            {actPagination.total} total)
          </span>
          <button
            type="button"
            className="adm-btn secondary sm"
            disabled={actPage <= 1}
            onClick={() => {
              setActLoading(true);
              setActPage((p) => p - 1);
            }}
          >
            Prev
          </button>
          <button
            type="button"
            className="adm-btn secondary sm"
            disabled={actPage >= actPagination.totalPages}
            onClick={() => {
              setActLoading(true);
              setActPage((p) => p + 1);
            }}
          >
            Next
          </button>
        </div>
      </section>
    </div>
  );
}
