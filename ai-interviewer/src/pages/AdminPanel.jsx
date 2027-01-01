import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Compass,
  Eye,
  FileCode2,
  Home,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import AdminGrowthAnalytics from "../components/AdminGrowthAnalytics";
import {
  createAdminQuestionApi,
  deleteAdminQuestionApi,
  deleteAdminUserApi,
  getAdminAuditLogsApi,
  getAdminFeedbackApi,
  getAdminInterviewDetailApi,
  getAdminInterviewsApi,
  getAdminOverviewApi,
  getAdminQuestionsApi,
  getAdminRoadmapsApi,
  getAdminUserDetailApi,
  getAdminUsersApi,
  reviewAdminFeedbackApi,
  setAdminUserStatusApi,
  updateAdminQuestionApi,
} from "../utils/api";
import "./AdminPanel.css";

const QUESTION_CATEGORIES = [
  "JavaScript",
  "Java",
  "Python",
  "C++",
  "DSA",
  "DBMS",
  "Operating Systems",
  "Computer Networks",
  "OOP",
  "React",
  "Node.js",
  "MongoDB",
  "System Design",
  "Software Engineering",
];

const NAV_SECTIONS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "analytics", label: "User Activity & Growth Analytics", icon: TrendingUp },
  { id: "users", label: "Users", icon: Users },
  { id: "questions", label: "Questions", icon: FileCode2 },
  { id: "interviews", label: "Interviews", icon: ClipboardList },
  { id: "roadmaps", label: "Learning Roadmaps", icon: Compass },
  { id: "feedback", label: "Feedback", icon: MessageSquare },
  { id: "audit", label: "Audit Logs", icon: Activity },
];

const EMPTY_MCQ_FORM = {
  questionType: "mcq",
  category: "JavaScript",
  difficulty: "Medium",
  isActive: true,
  question: "",
  options: ["", "", "", ""],
  correctIndex: 0,
  explanation: "",
};

const EMPTY_CODING_FORM = {
  questionType: "coding",
  category: "DSA",
  difficulty: "Medium",
  isActive: true,
  title: "",
  description: "",
  language: "javascript",
  constraintsText: "",
  examples: [{ input: "", output: "", explanation: "" }],
  testCases: [{ input: "", expectedOutput: "", isHidden: false }],
};

function fmtDate(d) {
  if (!d) return "—";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function AdminPanel({ user, onBackHome, onOpenDashboard, onLogout }) {
  const [section, setSection] = useState("overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(false);

  // Overview state
  const [overview, setOverview] = useState(null);

  // Users state
  const [users, setUsers] = useState([]);
  const [usersPage, setUsersPage] = useState(1);
  const [usersPagination, setUsersPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [usersSearch, setUsersSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);

  // Questions state
  const [questions, setQuestions] = useState([]);
  const [qPage, setQPage] = useState(1);
  const [qPagination, setQPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [qTypeFilter, setQTypeFilter] = useState("");
  const [qCatFilter, setQCatFilter] = useState("All");
  const [qDiffFilter, setQDiffFilter] = useState("");
  const [qSearch, setQSearch] = useState("");
  const [qModalOpen, setQModalOpen] = useState(false);
  const [qEditingId, setQEditingId] = useState(null);
  const [qForm, setQForm] = useState(EMPTY_MCQ_FORM);
  const [qSaving, setQSaving] = useState(false);

  // Interviews state
  const [interviews, setInterviews] = useState([]);
  const [ivPage, setIvPage] = useState(1);
  const [ivPagination, setIvPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [ivModeFilter, setIvModeFilter] = useState("");
  const [ivSearch, setIvSearch] = useState("");
  const [ivFromDate, setIvFromDate] = useState("");
  const [ivToDate, setIvToDate] = useState("");
  const [selectedInterview, setSelectedInterview] = useState(null);

  // Roadmaps state
  const [roadmapStats, setRoadmapStats] = useState(null);

  // Feedback state
  const [feedbackList, setFeedbackList] = useState([]);
  const [fbPage, setFbPage] = useState(1);
  const [fbPagination, setFbPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [fbStatusFilter, setFbStatusFilter] = useState("");
  const [fbSearch, setFbSearch] = useState("");

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditPagination, setAuditPagination] = useState({ page: 1, totalPages: 1, total: 0 });

  // Confirmation dialog
  const [confirmState, setConfirmState] = useState(null);

  const notify = useCallback((type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  }, []);

  const loadSectionData = useCallback(
    async (target = section) => {
      setLoading(true);
      try {
        if (target === "overview") {
          const data = await getAdminOverviewApi();
          setOverview(data);
        } else if (target === "users") {
          const data = await getAdminUsersApi({ page: usersPage, search: usersSearch });
          setUsers(data.users || []);
          setUsersPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
        } else if (target === "questions") {
          const data = await getAdminQuestionsApi({
            page: qPage,
            questionType: qTypeFilter,
            category: qCatFilter === "All" ? "" : qCatFilter,
            difficulty: qDiffFilter,
            search: qSearch,
          });
          setQuestions(data.questions || []);
          setQPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
        } else if (target === "interviews") {
          const data = await getAdminInterviewsApi({
            page: ivPage,
            mode: ivModeFilter,
            fromDate: ivFromDate,
            toDate: ivToDate,
            search: ivSearch,
          });
          setInterviews(data.interviews || []);
          setIvPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
        } else if (target === "roadmaps") {
          const data = await getAdminRoadmapsApi();
          setRoadmapStats(data);
        } else if (target === "feedback") {
          const data = await getAdminFeedbackApi({
            page: fbPage,
            status: fbStatusFilter,
            search: fbSearch,
          });
          setFeedbackList(data.feedback || []);
          setFbPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
        } else if (target === "audit") {
          const data = await getAdminAuditLogsApi({ page: auditPage });
          setAuditLogs(data.logs || []);
          setAuditPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
        }
      } catch (err) {
        notify("error", err?.message || "Failed to load admin data.");
      } finally {
        setLoading(false);
      }
    },
    [
      section,
      usersPage,
      usersSearch,
      qPage,
      qTypeFilter,
      qCatFilter,
      qDiffFilter,
      qSearch,
      ivPage,
      ivModeFilter,
      ivFromDate,
      ivToDate,
      ivSearch,
      fbPage,
      fbStatusFilter,
      fbSearch,
      auditPage,
      notify,
    ]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        loadSectionData(section);
      }
    });
    return () => {
      active = false;
    };
  }, [section, loadSectionData]);

  // Question Modal Handlers
  const openAddQuestion = (type) => {
    setQEditingId(null);
    setQForm(type === "coding" ? { ...EMPTY_CODING_FORM, testCases: [{ input: "", expectedOutput: "", isHidden: false }], examples: [{ input: "", output: "", explanation: "" }] } : { ...EMPTY_MCQ_FORM, options: ["", "", "", ""] });
    setQModalOpen(true);
  };

  const openEditQuestion = (q) => {
    setQEditingId(q.id || q._id);
    if (q.questionType === "coding") {
      setQForm({
        questionType: "coding",
        category: q.category || "DSA",
        difficulty: q.difficulty || "Medium",
        isActive: q.isActive !== false,
        title: q.title || "",
        description: q.description || "",
        language: q.language || "javascript",
        constraintsText: Array.isArray(q.constraints) ? q.constraints.join("\n") : "",
        examples: q.examples?.length
          ? q.examples
          : [{ input: "", output: "", explanation: "" }],
        testCases: q.testCases?.length
          ? q.testCases
          : [{ input: "", expectedOutput: "", isHidden: false }],
      });
    } else {
      setQForm({
        questionType: "mcq",
        category: q.category || "JavaScript",
        difficulty: q.difficulty || "Medium",
        isActive: q.isActive !== false,
        question: q.question || "",
        options: Array.isArray(q.options)
          ? [...q.options, "", "", "", ""].slice(0, 4)
          : ["", "", "", ""],
        correctIndex: Number.isInteger(q.correctIndex) ? q.correctIndex : 0,
        explanation: q.explanation || "",
      });
    }
    setQModalOpen(true);
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    setQSaving(true);
    try {
      const payload =
        qForm.questionType === "coding"
          ? {
              questionType: "coding",
              category: qForm.category,
              difficulty: qForm.difficulty,
              isActive: qForm.isActive,
              title: qForm.title,
              description: qForm.description,
              language: qForm.language,
              constraints: qForm.constraintsText
                .split("\n")
                .map((s) => s.trim())
                .filter(Boolean),
              examples: qForm.examples,
              testCases: qForm.testCases,
            }
          : {
              questionType: "mcq",
              category: qForm.category,
              difficulty: qForm.difficulty,
              isActive: qForm.isActive,
              question: qForm.question,
              options: qForm.options,
              correctIndex: Number(qForm.correctIndex),
              explanation: qForm.explanation,
            };

      const res = qEditingId
        ? await updateAdminQuestionApi(qEditingId, payload)
        : await createAdminQuestionApi(payload);
      notify("success", res?.message || "Question saved.");
      setQModalOpen(false);
      await loadSectionData("questions");
    } catch (err) {
      notify("error", err?.message || "Failed to save question.");
    } finally {
      setQSaving(false);
    }
  };

  const handleToggleUserStatus = async (u) => {
    try {
      const res = await setAdminUserStatusApi(u.id, !u.isActive);
      notify("success", res?.message || "User status updated.");
      await loadSectionData("users");
    } catch (err) {
      notify("error", err?.message || "Failed to update user status.");
    }
  };

  const handleReviewFeedback = async (id) => {
    try {
      const res = await reviewAdminFeedbackApi(id);
      notify("success", res?.message || "Feedback marked as reviewed.");
      await loadSectionData("feedback");
    } catch (err) {
      notify("error", err?.message || "Failed to review feedback.");
    }
  };

  const activeNav = NAV_SECTIONS.find((n) => n.id === section) || NAV_SECTIONS[0];

  return (
    <div className="adm-layout">
      <aside className={`adm-sidebar ${mobileMenu ? "open" : ""}`}>
        <div className="adm-brand">
          <div className="adm-brand-icon">
            <ShieldCheck size={18} />
          </div>
          <span>Admin Panel</span>
        </div>

        <nav className="adm-nav" aria-label="Admin Navigation">
          {NAV_SECTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`adm-nav-item ${section === item.id ? "active" : ""}`}
                onClick={() => {
                  setSection(item.id);
                  setMobileMenu(false);
                }}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="adm-sidebar-footer">
          <button type="button" className="adm-nav-item" onClick={onOpenDashboard}>
            <LayoutDashboard size={16} />
            <span>User Dashboard</span>
          </button>
          <button type="button" className="adm-nav-item" onClick={onBackHome}>
            <Home size={16} />
            <span>Homepage</span>
          </button>
          <button type="button" className="adm-nav-item" onClick={onLogout}>
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            <button
              type="button"
              className="adm-mobile-btn"
              aria-label="Toggle admin menu"
              onClick={() => setMobileMenu((prev) => !prev)}
            >
              <Menu size={18} />
            </button>
            <h1>{activeNav.label}</h1>
          </div>

          <span className="adm-role-pill">
            <ShieldCheck size={13} />
            <span>{user?.name || "Admin"} • ADMIN</span>
          </span>
        </header>

        <main className="adm-content">
          {toast && (
            <div className={`adm-toast ${toast.type}`} role="status">
              {toast.type === "success" ? (
                <CheckCircle2 size={16} />
              ) : (
                <AlertCircle size={16} />
              )}
              <span>{toast.message}</span>
            </div>
          )}

          {section === "analytics" ? (
            <AdminGrowthAnalytics />
          ) : loading ? (
            <div className="adm-loading" role="status">
              <Loader2 size={20} className="adm-spin" />
              <span>Loading live data...</span>
            </div>
          ) : section === "overview" && overview ? (
            <>
              <div className="adm-kpi-grid">
                <div className="adm-kpi-card">
                  <small>Total Users</small>
                  <strong>{overview.stats.totalUsers}</strong>
                  <span>Registered accounts</span>
                </div>
                <div className="adm-kpi-card">
                  <small>Completed Interviews</small>
                  <strong>{overview.stats.totalInterviews}</strong>
                  <span>Avg Score: {overview.stats.avgPlatformScore}%</span>
                </div>
                <div className="adm-kpi-card">
                  <small>Practice Sessions</small>
                  <strong>{overview.stats.totalPracticeSessions}</strong>
                  <span>Completed drills</span>
                </div>
                <div className="adm-kpi-card">
                  <small>Roadmap Users</small>
                  <strong>{overview.stats.totalRoadmapUsers}</strong>
                  <span>Active learners</span>
                </div>
                <div className="adm-kpi-card">
                  <small>MCQ Questions</small>
                  <strong>{overview.stats.totalMcqQuestions}</strong>
                  <span>Admin-managed bank</span>
                </div>
                <div className="adm-kpi-card">
                  <small>Coding Questions</small>
                  <strong>{overview.stats.totalCodingQuestions}</strong>
                  <span>
                    {overview.stats.managedCodingQuestions} custom / {overview.stats.builtInCodingQuestions} built-in
                  </span>
                </div>
                <div className="adm-kpi-card">
                  <small>Pending Feedback</small>
                  <strong>{overview.stats.pendingFeedbackCount}</strong>
                  <span>Awaiting review</span>
                </div>
                <div className="adm-kpi-card">
                  <small>Best Score</small>
                  <strong>{overview.stats.bestPlatformScore}%</strong>
                  <span>Platform high</span>
                </div>
              </div>

              <div className="adm-grid-2">
                <section className="adm-card">
                  <h2>Recent Registrations</h2>
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Role</th>
                          <th>Joined</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.recentUsers.map((u) => (
                          <tr key={u.id}>
                            <td>{u.name}</td>
                            <td>{u.email}</td>
                            <td>
                              <span className={`adm-badge ${u.role === "admin" ? "purple" : "blue"}`}>
                                {u.role}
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
                  <h2>Recent Interview Activity</h2>
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead>
                        <tr>
                          <th>Candidate</th>
                          <th>Role</th>
                          <th>Score</th>
                          <th>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {overview.recentInterviews.map((iv) => (
                          <tr key={iv.id}>
                            <td>{iv.userName}</td>
                            <td>{iv.role}</td>
                            <td>
                              <span className="adm-badge green">{iv.score}%</span>
                            </td>
                            <td>{fmtDate(iv.date)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            </>
          ) : section === "users" ? (
            <section className="adm-card">
              <div className="adm-toolbar">
                <div className="adm-filters">
                  <input
                    className="adm-input"
                    placeholder="Search by name or email..."
                    value={usersSearch}
                    onChange={(e) => {
                      setUsersSearch(e.target.value);
                      setUsersPage(1);
                    }}
                  />
                </div>
              </div>

              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Interviews</th>
                      <th>Avg Score</th>
                      <th>Registered</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.length === 0 ? (
                      <tr><td colSpan={7}>No users found.</td></tr>
                    ) : (
                      users.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <strong>{u.name}</strong>
                            <div style={{ fontSize: 11.5, color: "#94a3b8" }}>{u.email}</div>
                          </td>
                          <td>
                            <span className={`adm-badge ${u.role === "admin" ? "purple" : "blue"}`}>
                              {u.role}
                            </span>
                          </td>
                          <td>
                            <span className={`adm-badge ${u.isActive ? "green" : "red"}`}>
                              {u.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td>{u.interviewsCount}</td>
                          <td>{u.avgScore}%</td>
                          <td>{fmtDate(u.createdAt)}</td>
                          <td>
                            <div className="adm-actions">
                              <button
                                type="button"
                                className="adm-btn secondary sm"
                                onClick={async () => {
                                  const d = await getAdminUserDetailApi(u.id).catch(() => null);
                                  if (d) setSelectedUser(d);
                                }}
                              >
                                <Eye size={13} /> View
                              </button>
                              <button
                                type="button"
                                className={`adm-btn sm ${u.isActive ? "secondary" : "success"}`}
                                onClick={() => handleToggleUserStatus(u)}
                              >
                                {u.isActive ? "Deactivate" : "Activate"}
                              </button>
                              <button
                                type="button"
                                className="adm-btn danger sm"
                                onClick={() =>
                                  setConfirmState({
                                    title: "Delete User Account",
                                    message: `Permanently delete ${u.email} and their interview records?`,
                                    onConfirm: async () => {
                                      try {
                                        await deleteAdminUserApi(u.id);
                                        notify("success", "User deleted.");
                                        await loadSectionData("users");
                                      } catch (err) {
                                        notify("error", err?.message || "Delete failed.");
                                      }
                                    },
                                  })
                                }
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="adm-pagination">
                <span>
                  Page {usersPagination.page} of {usersPagination.totalPages} ({usersPagination.total} total)
                </span>
                <button
                  type="button"
                  className="adm-btn secondary sm"
                  disabled={usersPage <= 1}
                  onClick={() => setUsersPage((p) => p - 1)}
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="adm-btn secondary sm"
                  disabled={usersPage >= usersPagination.totalPages}
                  onClick={() => setUsersPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </section>
          ) : section === "questions" ? (
            <section className="adm-card">
              <div className="adm-toolbar">
                <div className="adm-filters">
                  <input
                    className="adm-input"
                    placeholder="Search questions..."
                    value={qSearch}
                    onChange={(e) => {
                      setQSearch(e.target.value);
                      setQPage(1);
                    }}
                  />
                  <select
                    className="adm-select"
                    value={qTypeFilter}
                    onChange={(e) => {
                      setQTypeFilter(e.target.value);
                      setQPage(1);
                    }}
                  >
                    <option value="">All Types</option>
                    <option value="mcq">MCQ</option>
                    <option value="coding">Coding</option>
                  </select>
                  <select
                    className="adm-select"
                    value={qCatFilter}
                    onChange={(e) => {
                      setQCatFilter(e.target.value);
                      setQPage(1);
                    }}
                  >
                    <option value="All">All Categories</option>
                    {QUESTION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    className="adm-select"
                    value={qDiffFilter}
                    onChange={(e) => {
                      setQDiffFilter(e.target.value);
                      setQPage(1);
                    }}
                  >
                    <option value="">All Difficulties</option>
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>

                <div className="adm-actions">
                  <button
                    type="button"
                    className="adm-btn primary"
                    onClick={() => openAddQuestion("mcq")}
                  >
                    <Plus size={15} /> Add MCQ
                  </button>
                  <button
                    type="button"
                    className="adm-btn secondary"
                    onClick={() => openAddQuestion("coding")}
                  >
                    <Plus size={15} /> Add Coding
                  </button>
                </div>
              </div>

              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Question / Title</th>
                      <th>Category</th>
                      <th>Difficulty</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {questions.length === 0 ? (
                      <tr><td colSpan={6}>No custom questions yet. Click Add MCQ or Add Coding to create one.</td></tr>
                    ) : (
                      questions.map((q) => (
                        <tr key={q.id}>
                          <td>
                            <span className={`adm-badge ${q.questionType === "coding" ? "blue" : "purple"}`}>
                              {q.questionType.toUpperCase()}
                            </span>
                          </td>
                          <td style={{ maxWidth: 380 }}>
                            {q.questionType === "coding" ? q.title : q.question}
                          </td>
                          <td>{q.category}</td>
                          <td>
                            <span
                              className={`adm-badge ${
                                q.difficulty === "Easy"
                                  ? "green"
                                  : q.difficulty === "Hard"
                                  ? "red"
                                  : "amber"
                              }`}
                            >
                              {q.difficulty}
                            </span>
                          </td>
                          <td>
                            <span className={`adm-badge ${q.isActive !== false ? "green" : "red"}`}>
                              {q.isActive !== false ? "Active" : "Hidden"}
                            </span>
                          </td>
                          <td>
                            <div className="adm-actions">
                              <button
                                type="button"
                                className="adm-btn secondary sm"
                                onClick={() => openEditQuestion(q)}
                              >
                                <Pencil size={13} /> Edit
                              </button>
                              <button
                                type="button"
                                className="adm-btn danger sm"
                                onClick={() =>
                                  setConfirmState({
                                    title: "Delete Question",
                                    message: "Delete this question from MongoDB? Already completed interviews will remain unchanged.",
                                    onConfirm: async () => {
                                      try {
                                        await deleteAdminQuestionApi(q.id);
                                        notify("success", "Question deleted.");
                                        await loadSectionData("questions");
                                      } catch (err) {
                                        notify("error", err?.message || "Delete failed.");
                                      }
                                    },
                                  })
                                }
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="adm-pagination">
                <span>
                  Page {qPagination.page} of {qPagination.totalPages} ({qPagination.total} total)
                </span>
                <button
                  type="button"
                  className="adm-btn secondary sm"
                  disabled={qPage <= 1}
                  onClick={() => setQPage((p) => p - 1)}
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="adm-btn secondary sm"
                  disabled={qPage >= qPagination.totalPages}
                  onClick={() => setQPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </section>
          ) : section === "interviews" ? (
            <section className="adm-card">
              <div className="adm-toolbar">
                <div className="adm-filters">
                  <input
                    className="adm-input"
                    placeholder="Search user or role..."
                    value={ivSearch}
                    onChange={(e) => {
                      setIvSearch(e.target.value);
                      setIvPage(1);
                    }}
                  />
                  <select
                    className="adm-select"
                    value={ivModeFilter}
                    onChange={(e) => {
                      setIvModeFilter(e.target.value);
                      setIvPage(1);
                    }}
                  >
                    <option value="">All Modes</option>
                    <option value="assessment">3-Stage Assessment</option>
                    <option value="coding">Coding</option>
                    <option value="voice">Voice</option>
                    <option value="text">Text</option>
                  </select>
                  <input
                    type="date"
                    className="adm-input"
                    value={ivFromDate}
                    onChange={(e) => {
                      setIvFromDate(e.target.value);
                      setIvPage(1);
                    }}
                  />
                  <input
                    type="date"
                    className="adm-input"
                    value={ivToDate}
                    onChange={(e) => {
                      setIvToDate(e.target.value);
                      setIvPage(1);
                    }}
                  />
                </div>
              </div>

              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Role / Mode</th>
                      <th>MCQ</th>
                      <th>Coding</th>
                      <th>Written</th>
                      <th>Overall</th>
                      <th>Date</th>
                      <th>Report</th>
                    </tr>
                  </thead>
                  <tbody>
                    {interviews.length === 0 ? (
                      <tr><td colSpan={8}>No interviews found.</td></tr>
                    ) : (
                      interviews.map((iv) => (
                        <tr key={iv.id}>
                          <td>{iv.userName}</td>
                          <td>
                            <strong>{iv.role}</strong>
                            <div style={{ fontSize: 11.5, color: "#94a3b8" }}>{iv.interviewMode}</div>
                          </td>
                          <td>{iv.mcqScore !== null ? `${iv.mcqScore}%` : "—"}</td>
                          <td>{iv.codingScore !== null ? `${iv.codingScore}%` : "—"}</td>
                          <td>{iv.voiceWrittenScore !== null ? `${iv.voiceWrittenScore}%` : "—"}</td>
                          <td><span className="adm-badge green">{iv.score}%</span></td>
                          <td>{fmtDate(iv.date)}</td>
                          <td>
                            <button
                              type="button"
                              className="adm-btn secondary sm"
                              onClick={async () => {
                                const d = await getAdminInterviewDetailApi(iv.id).catch(() => null);
                                if (d?.interview) setSelectedInterview(d.interview);
                              }}
                            >
                              <Eye size={13} /> View
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="adm-pagination">
                <span>
                  Page {ivPagination.page} of {ivPagination.totalPages} ({ivPagination.total} total)
                </span>
                <button
                  type="button"
                  className="adm-btn secondary sm"
                  disabled={ivPage <= 1}
                  onClick={() => setIvPage((p) => p - 1)}
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="adm-btn secondary sm"
                  disabled={ivPage >= ivPagination.totalPages}
                  onClick={() => setIvPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </section>
          ) : section === "roadmaps" && roadmapStats ? (
            <>
              <div className="adm-kpi-grid">
                <div className="adm-kpi-card">
                  <small>Total Roadmaps</small>
                  <strong>{roadmapStats.summary.totalRoadmaps}</strong>
                </div>
                <div className="adm-kpi-card">
                  <small>Avg Progress</small>
                  <strong>{roadmapStats.summary.avgProgressPct}%</strong>
                </div>
                <div className="adm-kpi-card">
                  <small>Completed Lessons</small>
                  <strong>{roadmapStats.summary.completedLessons}</strong>
                  <span>of {roadmapStats.summary.totalLessons} total</span>
                </div>
                <div className="adm-kpi-card">
                  <small>Completion Rate</small>
                  <strong>{roadmapStats.summary.completionRatePct}%</strong>
                </div>
              </div>

              <section className="adm-card">
                <h2>Learning Topics Completion Statistics</h2>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Topic</th>
                        <th>Level</th>
                        <th>Learners</th>
                        <th>Completed</th>
                        <th>In Progress</th>
                        <th>Completion Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {roadmapStats.topicStats.length === 0 ? (
                        <tr><td colSpan={6}>No roadmap activity recorded yet.</td></tr>
                      ) : (
                        roadmapStats.topicStats.map((t) => (
                          <tr key={t.name}>
                            <td><BookOpen size={13} style={{ marginRight: 6, verticalAlign: "middle" }} />{t.name}</td>
                            <td>{t.level}</td>
                            <td>{t.learners}</td>
                            <td>{t.completed}</td>
                            <td>{t.inProgress}</td>
                            <td><span className="adm-badge purple">{t.completionRate}%</span></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          ) : section === "feedback" ? (
            <section className="adm-card">
              <div className="adm-toolbar">
                <div className="adm-filters">
                  <input
                    className="adm-input"
                    placeholder="Search feedback..."
                    value={fbSearch}
                    onChange={(e) => {
                      setFbSearch(e.target.value);
                      setFbPage(1);
                    }}
                  />
                  <select
                    className="adm-select"
                    value={fbStatusFilter}
                    onChange={(e) => {
                      setFbStatusFilter(e.target.value);
                      setFbPage(1);
                    }}
                  >
                    <option value="">All Status</option>
                    <option value="pending">Pending</option>
                    <option value="reviewed">Reviewed</option>
                  </select>
                </div>
              </div>

              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Rating</th>
                      <th>Category</th>
                      <th>Comment</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {feedbackList.length === 0 ? (
                      <tr><td colSpan={6}>No user feedback submitted yet.</td></tr>
                    ) : (
                      feedbackList.map((f) => (
                        <tr key={f.id}>
                          <td>{f.userName || "Anonymous"}</td>
                          <td>{"★".repeat(f.rating)}{"☆".repeat(5 - f.rating)}</td>
                          <td>{f.category}</td>
                          <td style={{ maxWidth: 340 }}>{f.comment}</td>
                          <td>
                            <span className={`adm-badge ${f.status === "reviewed" ? "green" : "amber"}`}>
                              {f.status}
                            </span>
                          </td>
                          <td>
                            {f.status !== "reviewed" && (
                              <button
                                type="button"
                                className="adm-btn success sm"
                                onClick={() => handleReviewFeedback(f.id)}
                              >
                                <CheckCircle2 size={13} /> Mark Reviewed
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="adm-pagination">
                <span>
                  Page {fbPagination.page} of {fbPagination.totalPages} ({fbPagination.total} total)
                </span>
                <button
                  type="button"
                  className="adm-btn secondary sm"
                  disabled={fbPage <= 1}
                  onClick={() => setFbPage((p) => p - 1)}
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="adm-btn secondary sm"
                  disabled={fbPage >= fbPagination.totalPages}
                  onClick={() => setFbPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </section>
          ) : section === "audit" ? (
            <section className="adm-card">
              <h2>Admin Security Audit Logs</h2>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Admin</th>
                      <th>Action</th>
                      <th>Target</th>
                      <th>Summary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.length === 0 ? (
                      <tr><td colSpan={5}>No audit actions logged yet.</td></tr>
                    ) : (
                      auditLogs.map((l) => (
                        <tr key={l.id}>
                          <td>{fmtDate(l.createdAt)}</td>
                          <td>{l.adminEmail}</td>
                          <td><span className="adm-badge purple">{l.action}</span></td>
                          <td>{l.targetType}</td>
                          <td>{l.summary}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              <div className="adm-pagination">
                <span>
                  Page {auditPagination.page} of {auditPagination.totalPages} ({auditPagination.total} total)
                </span>
                <button
                  type="button"
                  className="adm-btn secondary sm"
                  disabled={auditPage <= 1}
                  onClick={() => setAuditPage((p) => p - 1)}
                >
                  Prev
                </button>
                <button
                  type="button"
                  className="adm-btn secondary sm"
                  disabled={auditPage >= auditPagination.totalPages}
                  onClick={() => setAuditPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </section>
          ) : null}
        </main>
      </div>

      {/* Add / Edit Question Modal */}
      {qModalOpen && (
        <div className="adm-modal-overlay" role="dialog" aria-modal="true" onClick={() => setQModalOpen(false)}>
          <form className="adm-modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSaveQuestion}>
            <div className="adm-modal-head">
              <h3>
                {qEditingId ? "Edit" : "Add"}{" "}
                {qForm.questionType === "coding" ? "Coding Question" : "MCQ Question"}
              </h3>
              <button type="button" className="adm-btn secondary sm" onClick={() => setQModalOpen(false)}>
                <X size={15} />
              </button>
            </div>

            <div className="adm-form-grid">
              <div className="adm-field">
                <label>Category</label>
                <select
                  className="adm-select"
                  value={qForm.category}
                  onChange={(e) => setQForm((prev) => ({ ...prev, category: e.target.value }))}
                >
                  {QUESTION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="adm-field">
                <label>Difficulty</label>
                <select
                  className="adm-select"
                  value={qForm.difficulty}
                  onChange={(e) => setQForm((prev) => ({ ...prev, difficulty: e.target.value }))}
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>

              {qForm.questionType === "mcq" ? (
                <>
                  <div className="adm-field full">
                    <label>Question Text</label>
                    <textarea
                      className="adm-textarea"
                      required
                      value={qForm.question}
                      onChange={(e) => setQForm((prev) => ({ ...prev, question: e.target.value }))}
                    />
                  </div>
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="adm-field">
                      <label>Option {idx + 1}</label>
                      <input
                        className="adm-input"
                        required
                        value={qForm.options[idx] || ""}
                        onChange={(e) =>
                          setQForm((prev) => {
                            const nextOpts = [...prev.options];
                            nextOpts[idx] = e.target.value;
                            return { ...prev, options: nextOpts };
                          })
                        }
                      />
                    </div>
                  ))}
                  <div className="adm-field">
                    <label>Correct Answer</label>
                    <select
                      className="adm-select"
                      value={qForm.correctIndex}
                      onChange={(e) =>
                        setQForm((prev) => ({ ...prev, correctIndex: Number(e.target.value) }))
                      }
                    >
                      <option value={0}>Option 1</option>
                      <option value={1}>Option 2</option>
                      <option value={2}>Option 3</option>
                      <option value={3}>Option 4</option>
                    </select>
                  </div>
                  <div className="adm-field full">
                    <label>Explanation</label>
                    <textarea
                      className="adm-textarea"
                      value={qForm.explanation}
                      onChange={(e) => setQForm((prev) => ({ ...prev, explanation: e.target.value }))}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="adm-field">
                    <label>Title</label>
                    <input
                      className="adm-input"
                      required
                      value={qForm.title}
                      onChange={(e) => setQForm((prev) => ({ ...prev, title: e.target.value }))}
                    />
                  </div>
                  <div className="adm-field">
                    <label>Primary Language</label>
                    <select
                      className="adm-select"
                      value={qForm.language}
                      onChange={(e) => setQForm((prev) => ({ ...prev, language: e.target.value }))}
                    >
                      <option value="javascript">JavaScript</option>
                      <option value="python">Python</option>
                      <option value="java">Java</option>
                      <option value="cpp">C++</option>
                    </select>
                  </div>
                  <div className="adm-field full">
                    <label>Problem Description</label>
                    <textarea
                      className="adm-textarea"
                      required
                      value={qForm.description}
                      onChange={(e) => setQForm((prev) => ({ ...prev, description: e.target.value }))}
                    />
                  </div>
                  <div className="adm-field full">
                    <label>Constraints (one per line)</label>
                    <textarea
                      className="adm-textarea"
                      value={qForm.constraintsText}
                      onChange={(e) => setQForm((prev) => ({ ...prev, constraintsText: e.target.value }))}
                    />
                  </div>
                  <div className="adm-field full">
                    <label>Test Cases (check Hidden for private test cases)</label>
                    {qForm.testCases.map((tc, idx) => (
                      <div key={idx} className="adm-tc-row">
                        <input
                          className="adm-input"
                          placeholder="Input"
                          value={tc.input}
                          onChange={(e) =>
                            setQForm((prev) => {
                              const next = [...prev.testCases];
                              next[idx] = { ...next[idx], input: e.target.value };
                              return { ...prev, testCases: next };
                            })
                          }
                        />
                        <input
                          className="adm-input"
                          placeholder="Expected Output"
                          required
                          value={tc.expectedOutput}
                          onChange={(e) =>
                            setQForm((prev) => {
                              const next = [...prev.testCases];
                              next[idx] = { ...next[idx], expectedOutput: e.target.value };
                              return { ...prev, testCases: next };
                            })
                          }
                        />
                        <label style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <input
                            type="checkbox"
                            checked={Boolean(tc.isHidden)}
                            onChange={(e) =>
                              setQForm((prev) => {
                                const next = [...prev.testCases];
                                next[idx] = { ...next[idx], isHidden: e.target.checked };
                                return { ...prev, testCases: next };
                              })
                            }
                          />
                          Hidden
                        </label>
                        {qForm.testCases.length > 1 && (
                          <button
                            type="button"
                            className="adm-btn danger sm"
                            onClick={() =>
                              setQForm((prev) => ({
                                ...prev,
                                testCases: prev.testCases.filter((_, i) => i !== idx),
                              }))
                            }
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      className="adm-btn secondary sm"
                      onClick={() =>
                        setQForm((prev) => ({
                          ...prev,
                          testCases: [...prev.testCases, { input: "", expectedOutput: "", isHidden: false }],
                        }))
                      }
                    >
                      <Plus size={13} /> Add Test Case
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="adm-actions" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="adm-btn secondary" onClick={() => setQModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="adm-btn primary" disabled={qSaving}>
                {qSaving ? "Saving..." : qEditingId ? "Update Question" : "Create Question"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="adm-modal-overlay" role="dialog" aria-modal="true" onClick={() => setSelectedUser(null)}>
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>{selectedUser.user.name}</h3>
              <button type="button" className="adm-btn secondary sm" onClick={() => setSelectedUser(null)}>
                <X size={15} />
              </button>
            </div>
            <p style={{ margin: 0, color: "#94a3b8", fontSize: 13 }}>
              {selectedUser.user.email} • Role: <strong>{selectedUser.user.role}</strong> • Joined {fmtDate(selectedUser.user.createdAt)}
            </p>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr><th>Role</th><th>Mode</th><th>Score</th><th>Date</th></tr>
                </thead>
                <tbody>
                  {selectedUser.interviews.length === 0 ? (
                    <tr><td colSpan={4}>No completed interviews yet.</td></tr>
                  ) : (
                    selectedUser.interviews.map((iv) => (
                      <tr key={iv.id}>
                        <td>{iv.role}</td>
                        <td>{iv.interviewMode}</td>
                        <td>{iv.score}%</td>
                        <td>{fmtDate(iv.date)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Interview Detail Modal */}
      {selectedInterview && (
        <div className="adm-modal-overlay" role="dialog" aria-modal="true" onClick={() => setSelectedInterview(null)}>
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3>{selectedInterview.role} Report</h3>
              <button type="button" className="adm-btn secondary sm" onClick={() => setSelectedInterview(null)}>
                <X size={15} />
              </button>
            </div>
            <p style={{ margin: 0, color: "#cbd5e1", fontSize: 13 }}>
              Candidate: <strong>{selectedInterview.userName}</strong> • Overall Score: <strong>{selectedInterview.score}%</strong> ({selectedInterview.performance})
            </p>
            {selectedInterview.aiFeedback?.summary && (
              <p style={{ margin: 0, fontSize: 13.5, color: "#94a3b8", lineHeight: 1.55 }}>
                {selectedInterview.aiFeedback.summary}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmState && (
        <div className="adm-modal-overlay" role="dialog" aria-modal="true" onClick={() => setConfirmState(null)}>
          <div className="adm-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <h3>{confirmState.title}</h3>
            <p style={{ margin: 0, color: "#cbd5e1", fontSize: 14 }}>{confirmState.message}</p>
            <div className="adm-actions" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="adm-btn secondary" onClick={() => setConfirmState(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="adm-btn danger"
                onClick={async () => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  await fn();
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
