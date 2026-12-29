import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  CheckCircle2,
  Clock,
  Code2,
  Flame,
  History,
  Layers,
  ListChecks,
  Loader2,
  Play,
  Send,
  Sparkles,
  Target,
  Trophy,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import CodeEditor from "../components/CodeEditor";
import CodingResultsPanel from "../components/CodingResultsPanel";
import {
  getPracticeCodingProblemsApi,
  getPracticeHistoryApi,
  getPracticeProgressApi,
  getPracticeRecommendationsApi,
  getPracticeSessionApi,
  getPracticeTopicsApi,
  runPracticeCodingApi,
  savePracticeMcqDraftApi,
  startPracticeCodingApi,
  startPracticeMcqApi,
  submitPracticeCodingApi,
  submitPracticeMcqApi,
} from "../utils/api";
import {
  getDefaultStarterCode,
  normalizeCodeFormatting,
} from "../utils/codeFormatting";
import "./PracticeMode.css";

const DIFFICULTIES = ["Easy", "Medium", "Hard", "Mixed"];
const MCQ_LENGTHS = [10, 20, 30, 50];
const MCQ_TIMERS = [
  { label: "No Timer", value: 0 },
  { label: "30s / Q", value: 30 },
  { label: "60s / Q", value: 60 },
  { label: "90s / Q", value: 90 },
];
const CODING_LANGS = [
  { id: "javascript", label: "JavaScript" },
  { id: "python", label: "Python" },
  { id: "java", label: "Java" },
  { id: "cpp", label: "C++" },
];
const OPTION_LETTERS = ["A", "B", "C", "D"];

function formatSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(
    s % 60
  ).padStart(2, "0")}`;
}

export default function PracticeMode({
  user,
  onBackHome,
  onOpenMockInterview,
  onOpenLeaderboard,
  onOpenDashboard,
  onAuthExpired,
}) {
  // Views: "home" | "topics" | "mcq-config" | "mcq-active" | "mcq-result" | "coding-list" | "coding-active" | "personalized" | "history" | "progress"
  const [view, setView] = useState("home");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Catalog data
  const [topics, setTopics] = useState([]);
  const [codingProblems, setCodingProblems] = useState([]);
  const [recommendations, setRecommendations] = useState(null);
  const [historyList, setHistoryList] = useState([]);
  const [progressData, setProgressData] = useState(null);

  // MCQ config & session state
  const [selectedTopic, setSelectedTopic] = useState("JavaScript");
  const [selectedDifficulty, setSelectedDifficulty] = useState("Mixed");
  const [mcqLength, setMcqLength] = useState(10);
  const [mcqTimer, setMcqTimer] = useState(60);
  const [activeMcqSession, setActiveMcqSession] = useState(null);
  const [mcqIdx, setMcqIdx] = useState(0);
  const [mcqAnswers, setMcqAnswers] = useState([]);
  const [mcqRemaining, setMcqRemaining] = useState(0);
  const [mcqStartedAt, setMcqStartedAt] = useState(0);
  const mcqDeadlineRef = useRef(0);
  const mcqSubmittingRef = useRef(false);

  // Coding Practice state
  const [codingSession, setCodingSession] = useState(null);
  const [codingLang, setCodingLang] = useState("javascript");
  const [codeValue, setCodeValue] = useState("");
  const [customStdin, setCustomStdin] = useState("");
  const [codingRunResult, setCodingRunResult] = useState(null);
  const [codingBusy, setCodingBusy] = useState(false);
  const [codingAction, setCodingAction] = useState("run");

  // History filters
  const [histType, setHistType] = useState("all");
  const [histDiff, setHistDiff] = useState("all");
  const [histTopic, setHistTopic] = useState("all");

  const handleApiErr = useCallback(
    (err, fallback = "Something went wrong.") => {
      if (err?.status === 401 && onAuthExpired) {
        onAuthExpired();
        return;
      }
      setError(err?.message || fallback);
    },
    [onAuthExpired]
  );

  useEffect(() => {
    getPracticeTopicsApi()
      .then((res) => setTopics(res?.topics || []))
      .catch((err) => handleApiErr(err, "Failed to load practice topics."));
  }, [handleApiErr]);

  const openTopics = () => {
    setError("");
    setView("topics");
  };

  const openMcqConfig = (topicName = selectedTopic) => {
    setSelectedTopic(topicName);
    setError("");
    setView("mcq-config");
  };

  const openCodingList = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await getPracticeCodingProblemsApi();
      setCodingProblems(res?.problems || []);
      setView("coding-list");
    } catch (err) {
      handleApiErr(err, "Failed to load coding problems.");
    } finally {
      setLoading(false);
    }
  };

  const openPersonalized = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await getPracticeRecommendationsApi();
      setRecommendations(res);
      setView("personalized");
    } catch (err) {
      handleApiErr(err, "Failed to load AI recommendations.");
    } finally {
      setLoading(false);
    }
  };

  const loadHistory = useCallback(
    async (overrides = {}) => {
      setError("");
      setLoading(true);
      try {
        const res = await getPracticeHistoryApi({
          type: overrides.type ?? histType,
          difficulty: overrides.difficulty ?? histDiff,
          topic: overrides.topic ?? histTopic,
        });
        setHistoryList(res?.sessions || []);
      } catch (err) {
        handleApiErr(err, "Failed to load practice history.");
      } finally {
        setLoading(false);
      }
    },
    [handleApiErr, histDiff, histTopic, histType]
  );

  const openHistory = async () => {
    setView("history");
    await loadHistory();
  };

  const openProgress = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await getPracticeProgressApi();
      setProgressData(res);
      setView("progress");
    } catch (err) {
      handleApiErr(err, "Failed to load progress analytics.");
    } finally {
      setLoading(false);
    }
  };

  // Start MCQ Practice
  const handleStartMcq = async (override = {}) => {
    setError("");
    setLoading(true);
    try {
      const topic = override.topic || selectedTopic;
      const difficulty = override.difficulty || selectedDifficulty;
      const timerSec = override.timerSecondsPerQuestion ?? mcqTimer;
      const res = await startPracticeMcqApi({
        topic,
        difficulty,
        questionCount: override.questionCount || mcqLength,
        timerSecondsPerQuestion: timerSec,
        practiceType: override.practiceType || "mcq",
      });
      const sess = res.session;
      setActiveMcqSession(sess);
      setMcqAnswers(Array(sess.questions.length).fill(-1));
      setMcqIdx(0);
      setMcqStartedAt(Date.now());
      if (timerSec > 0) {
        mcqDeadlineRef.current = Date.now() + timerSec * 1000;
        setMcqRemaining(timerSec);
      } else {
        mcqDeadlineRef.current = 0;
        setMcqRemaining(0);
      }
      setView("mcq-active");
    } catch (err) {
      handleApiErr(err, "Failed to start MCQ practice.");
    } finally {
      setLoading(false);
    }
  };

  // Per-question MCQ timer
  useEffect(() => {
    if (view !== "mcq-active" || !activeMcqSession) return undefined;
    const perQ = Number(activeMcqSession.timerSecondsPerQuestion) || 0;
    if (perQ <= 0) return undefined;

    mcqDeadlineRef.current = Date.now() + perQ * 1000;

    const tick = () => {
      const left = Math.max(
        0,
        Math.ceil((mcqDeadlineRef.current - Date.now()) / 1000)
      );
      setMcqRemaining(left);
      if (left <= 0) {
        if (mcqIdx < activeMcqSession.questions.length - 1) {
          setMcqIdx((p) => p + 1);
        } else if (!mcqSubmittingRef.current) {
          clearInterval(interval);
        }
      }
    };

    const initialTick = setTimeout(tick, 0);
    const interval = setInterval(tick, 300);

    return () => {
      clearTimeout(initialTick);
      clearInterval(interval);
    };
  }, [activeMcqSession, mcqIdx, view]);

  const handleSelectMcqOption = (optIdx) => {
    if (!activeMcqSession || activeMcqSession.status === "completed") return;
    const next = mcqAnswers.map((v, i) => (i === mcqIdx ? optIdx : v));
    setMcqAnswers(next);
    savePracticeMcqDraftApi(activeMcqSession.sessionId, next).catch(() => {});
  };

  const handleSubmitMcq = async (skipConfirm = false) => {
    if (!activeMcqSession || mcqSubmittingRef.current) return;
    if (
      !skipConfirm &&
      !window.confirm("Submit your practice session and view answers & feedback?")
    ) {
      return;
    }
    mcqSubmittingRef.current = true;
    setLoading(true);
    setError("");
    try {
      const elapsed = Math.max(1, Math.round((Date.now() - mcqStartedAt) / 1000));
      const res = await submitPracticeMcqApi(activeMcqSession.sessionId, {
        answers: mcqAnswers,
        timeTakenSeconds: elapsed,
      });
      setActiveMcqSession(res.session);
      setView("mcq-result");
    } catch (err) {
      handleApiErr(err, "Failed to submit practice.");
    } finally {
      mcqSubmittingRef.current = false;
      setLoading(false);
    }
  };

  // Coding Practice handlers
  const handleOpenCodingProblem = async (problem) => {
    setError("");
    setLoading(true);
    try {
      const res = await startPracticeCodingApi({
        problemId: problem.id,
        language: codingLang,
      });
      const sess = res.session;
      const q = sess.questions?.[0];
      setCodingSession(sess);
      setCodingRunResult(null);
      setCustomStdin("");
      setCodeValue(
        normalizeCodeFormatting(
          q?.starterCode?.[codingLang] || getDefaultStarterCode(codingLang),
          codingLang
        )
      );
      setView("coding-active");
    } catch (err) {
      handleApiErr(err, "Failed to start coding practice.");
    } finally {
      setLoading(false);
    }
  };

  const handleSwitchCodingLang = (nextLang) => {
    setCodingLang(nextLang);
    const q = codingSession?.questions?.[0];
    setCodeValue(
      normalizeCodeFormatting(
        q?.starterCode?.[nextLang] || getDefaultStarterCode(nextLang),
        nextLang
      )
    );
    setCodingRunResult(null);
  };

  const handleRunPracticeCode = async (useCustom = false) => {
    if (!codingSession || codingBusy) return;
    setCodingBusy(true);
    setCodingAction(useCustom ? "custom" : "run");
    setError("");
    try {
      const res = await runPracticeCodingApi(codingSession.sessionId, {
        code: codeValue,
        language: codingLang,
        customInput: useCustom ? customStdin : undefined,
      });
      setCodingRunResult(res);
    } catch (err) {
      handleApiErr(err, "Code execution failed.");
    } finally {
      setCodingBusy(false);
    }
  };

  const handleSubmitPracticeCode = async () => {
    if (!codingSession || codingBusy) return;
    setCodingBusy(true);
    setCodingAction("submit");
    setError("");
    try {
      const res = await submitPracticeCodingApi(codingSession.sessionId, {
        code: codeValue,
        language: codingLang,
      });
      setCodingSession(res.session);
    } catch (err) {
      handleApiErr(err, "Code submission failed.");
    } finally {
      setCodingBusy(false);
    }
  };

  const handleOpenHistorySession = async (sessionId) => {
    setError("");
    setLoading(true);
    try {
      const res = await getPracticeSessionApi(sessionId);
      const sess = res.session;
      if (sess.practiceType === "coding") {
        setCodingSession(sess);
        setCodeValue(sess.submittedCode || "");
        setView("coding-active");
      } else {
        setActiveMcqSession(sess);
        setMcqAnswers(sess.answers || []);
        setView("mcq-result");
      }
    } catch (err) {
      handleApiErr(err, "Failed to load practice session.");
    } finally {
      setLoading(false);
    }
  };

  const groupedTopics = useMemo(() => {
    const groups = {};
    for (const t of topics) {
      const cat = t.category || "Other";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(t);
    }
    return groups;
  }, [topics]);

  const activeProblem = codingSession?.questions?.[0] || null;

  return (
    <div className="practice-page">
      <div className="practice-shell">
        <header className="practice-topbar">
          <button type="button" className="practice-brand-btn" onClick={onBackHome}>
            <Brain size={21} />
            <span>InterviewAI</span>
          </button>

          <nav className="practice-nav" aria-label="Practice Navigation">
            <button type="button" onClick={onBackHome}>Home</button>
            <button type="button" className="active" onClick={() => setView("home")}>
              Practice
            </button>
            <button type="button" onClick={onOpenMockInterview}>Mock Interview</button>
            <button type="button" onClick={onOpenLeaderboard || openProgress}>Leaderboard</button>
            <button type="button" onClick={onOpenDashboard}>Dashboard</button>
          </nav>

          <div className="practice-user-pill">
            {user?.name || "Candidate"}
          </div>
        </header>

        {error && (
          <div className="practice-error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* ===== PRACTICE HOME DASHBOARD (6 Cards) ===== */}
        {view === "home" && (
          <section className="practice-home">
            <div className="practice-hero">
              <span className="practice-kicker">
                <Sparkles size={13} />
                AI-POWERED PRACTICE MODE
              </span>
              <h1>Master Technical Concepts &amp; Coding</h1>
              <p>
                Practice MCQs, solve real coding challenges in isolated sandboxes, receive Gemini AI feedback, and track your growth separately from Mock Interviews.
              </p>
            </div>

            <div className="practice-cards-grid">
              <button type="button" className="practice-hub-card" onClick={() => openMcqConfig("JavaScript")}>
                <div className="hub-icon purple"><ListChecks size={22} /></div>
                <h3>MCQ Practice</h3>
                <p>10, 20, 30, or 50 timed or untimed MCQs with detailed explanations after submission.</p>
                <span className="hub-cta">Start MCQ <ArrowRight size={14} /></span>
              </button>

              <button type="button" className="practice-hub-card" onClick={openCodingList}>
                <div className="hub-icon cyan"><Code2 size={22} /></div>
                <h3>Coding Practice</h3>
                <p>Solve algorithm &amp; dev problems in Java, Python, C++, or JavaScript with hidden tests.</p>
                <span className="hub-cta">Solve Problems <ArrowRight size={14} /></span>
              </button>

              <button type="button" className="practice-hub-card" onClick={openTopics}>
                <div className="hub-icon blue"><BookOpen size={22} /></div>
                <h3>Topic-wise Practice</h3>
                <p>16 core subjects across Programming, Core CS (DSA, DBMS, OS, CN), and Web Dev.</p>
                <span className="hub-cta">Browse Topics <ArrowRight size={14} /></span>
              </button>

              <button type="button" className="practice-hub-card" onClick={openPersonalized}>
                <div className="hub-icon pink"><Sparkles size={22} /></div>
                <h3>AI Personalized Practice</h3>
                <p>Smart recommendations built from your real weak topics and previous performance.</p>
                <span className="hub-cta">Get Plan <ArrowRight size={14} /></span>
              </button>

              <button type="button" className="practice-hub-card" onClick={openHistory}>
                <div className="hub-icon green"><History size={22} /></div>
                <h3>Practice History</h3>
                <p>Filter past MCQ &amp; coding sessions by type, topic, or difficulty and reopen results.</p>
                <span className="hub-cta">View History <ArrowRight size={14} /></span>
              </button>

              <button type="button" className="practice-hub-card" onClick={openProgress}>
                <div className="hub-icon amber"><BarChart3 size={22} /></div>
                <h3>My Progress</h3>
                <p>Track streaks, MCQ accuracy, coding success rate, and topic-wise charts.</p>
                <span className="hub-cta">View Analytics <ArrowRight size={14} /></span>
              </button>
            </div>
          </section>
        )}

        {/* ===== TOPIC-WISE SELECTION ===== */}
        {view === "topics" && (
          <section className="practice-panel">
            <div className="panel-head-row">
              <div>
                <h2>Topic-wise Practice</h2>
                <p>Choose any subject to start a focused practice session.</p>
              </div>
              <button type="button" className="p-secondary-btn" onClick={() => setView("home")}>
                <ArrowLeft size={15} /> Back
              </button>
            </div>

            {Object.entries(groupedTopics).map(([cat, list]) => (
              <div key={cat} className="topic-category-block">
                <h3><Layers size={16} /> {cat}</h3>
                <div className="topics-grid">
                  {list.map((t) => (
                    <div key={t.id} className="topic-card">
                      <h4>{t.name}</h4>
                      <p>{t.description}</p>
                      <div className="topic-meta">
                        <span>{t.availableQuestions}+ Qs (AI Enabled)</span>
                        <span>
                          E:{t.difficultyDistribution.Easy}% M:{t.difficultyDistribution.Medium}% H:{t.difficultyDistribution.Hard}%
                        </span>
                      </div>
                      <button
                        type="button"
                        className="p-primary-btn small"
                        onClick={() => openMcqConfig(t.name)}
                      >
                        Start Practice <ArrowRight size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}

        {/* ===== MCQ CONFIG ===== */}
        {view === "mcq-config" && (
          <section className="practice-panel narrow">
            <div className="panel-head-row">
              <div>
                <h2>Configure MCQ Practice</h2>
                <p>Topic: <strong>{selectedTopic}</strong></p>
              </div>
              <button type="button" className="p-secondary-btn" onClick={() => setView("topics")}>
                <ArrowLeft size={15} /> Topics
              </button>
            </div>

            <div className="config-group">
              <label>Topic</label>
              <select
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                className="p-select"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.name}>{t.name}</option>
                ))}
              </select>
            </div>

            <div className="config-group">
              <label>Difficulty</label>
              <div className="pill-options">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    className={`pill-opt ${selectedDifficulty === d ? "active" : ""}`}
                    onClick={() => setSelectedDifficulty(d)}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="config-group">
              <label>Number of Questions</label>
              <div className="pill-options">
                {MCQ_LENGTHS.map((len) => (
                  <button
                    key={len}
                    type="button"
                    className={`pill-opt ${mcqLength === len ? "active" : ""}`}
                    onClick={() => setMcqLength(len)}
                  >
                    {len} Questions
                  </button>
                ))}
              </div>
            </div>

            <div className="config-group">
              <label>Timer Option</label>
              <div className="pill-options">
                {MCQ_TIMERS.map((tm) => (
                  <button
                    key={tm.value}
                    type="button"
                    className={`pill-opt ${mcqTimer === tm.value ? "active" : ""}`}
                    onClick={() => setMcqTimer(tm.value)}
                  >
                    {tm.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="p-primary-btn"
              disabled={loading}
              onClick={() => handleStartMcq()}
            >
              {loading ? <Loader2 size={16} className="spin" /> : <Play size={16} />}
              <span>{loading ? "Generating Questions..." : "Start MCQ Practice"}</span>
            </button>
          </section>
        )}

        {/* ===== ACTIVE MCQ ENGINE ===== */}
        {view === "mcq-active" && activeMcqSession && (
          <section className="practice-mcq-layout">
            <aside className="practice-panel palette-aside">
              <div className="panel-subhead">
                <strong>Question Palette</strong>
                <span>{mcqAnswers.filter((a) => a >= 0).length}/{activeMcqSession.questions.length} Answered</span>
              </div>
              <div className="p-palette-grid">
                {activeMcqSession.questions.map((q, i) => (
                  <button
                    key={q.questionId || i}
                    type="button"
                    className={`p-palette-btn ${mcqAnswers[i] >= 0 ? "done" : ""} ${i === mcqIdx ? "current" : ""}`}
                    onClick={() => setMcqIdx(i)}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="p-primary-btn full"
                disabled={loading}
                onClick={() => handleSubmitMcq(false)}
              >
                <Send size={15} /> Submit Practice
              </button>
            </aside>

            <main className="practice-panel">
              <div className="panel-head-row">
                <span>Question {mcqIdx + 1} of {activeMcqSession.questions.length}</span>
                {activeMcqSession.timerSecondsPerQuestion > 0 && (
                  <span className={`p-timer-pill ${mcqRemaining <= 10 ? "warn" : ""}`}>
                    <Clock size={14} /> {formatSec(mcqRemaining)}
                  </span>
                )}
              </div>

              <h2 className="p-question-text">
                {activeMcqSession.questions[mcqIdx]?.question}
              </h2>

              <div className="p-options-list">
                {(activeMcqSession.questions[mcqIdx]?.options || []).map((opt, idx) => {
                  const selected = mcqAnswers[mcqIdx] === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      className={`p-option-btn ${selected ? "selected" : ""}`}
                      onClick={() => handleSelectMcqOption(idx)}
                    >
                      <span className="opt-letter">{OPTION_LETTERS[idx]}</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="p-mcq-footer">
                <button
                  type="button"
                  className="p-secondary-btn"
                  disabled={mcqIdx === 0}
                  onClick={() => setMcqIdx((p) => Math.max(0, p - 1))}
                >
                  <ArrowLeft size={15} /> Previous
                </button>
                {mcqIdx < activeMcqSession.questions.length - 1 ? (
                  <button
                    type="button"
                    className="p-primary-btn"
                    onClick={() => setMcqIdx((p) => p + 1)}
                  >
                    Next <ArrowRight size={15} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="p-primary-btn"
                    disabled={loading}
                    onClick={() => handleSubmitMcq(false)}
                  >
                    Submit Practice <Send size={15} />
                  </button>
                )}
              </div>
            </main>
          </section>
        )}

        {/* ===== MCQ RESULT & EXPLANATIONS ===== */}
        {view === "mcq-result" && activeMcqSession && (
          <section className="practice-panel">
            <div className="panel-head-row">
              <div>
                <h2>Practice Result: {activeMcqSession.topic}</h2>
                <p>Difficulty: {activeMcqSession.difficulty} • Score: <strong>{activeMcqSession.score}%</strong></p>
              </div>
              <button type="button" className="p-secondary-btn" onClick={() => setView("home")}>
                Back to Practice
              </button>
            </div>

            <div className="p-kpi-strip">
              <div className="p-kpi"><small>Total</small><strong>{activeMcqSession.totalQuestions}</strong></div>
              <div className="p-kpi"><small>Correct</small><strong className="pass">{activeMcqSession.correctCount}</strong></div>
              <div className="p-kpi"><small>Incorrect</small><strong className="fail">{activeMcqSession.incorrectCount}</strong></div>
              <div className="p-kpi"><small>Unanswered</small><strong>{activeMcqSession.unansweredCount}</strong></div>
              <div className="p-kpi"><small>Accuracy</small><strong>{activeMcqSession.accuracyPct}%</strong></div>
              <div className="p-kpi"><small>Time</small><strong>{formatSec(activeMcqSession.timeTakenSeconds)}</strong></div>
            </div>

            {activeMcqSession.aiFeedback && (
              <div className="p-ai-box">
                <h3><Sparkles size={16} /> AI Feedback</h3>
                <p>{activeMcqSession.aiFeedback.overallPerformance}</p>
                <p><strong>Next Session:</strong> {activeMcqSession.aiFeedback.suggestedNextSession}</p>
              </div>
            )}

            <div className="p-review-list">
              {(activeMcqSession.questions || []).map((q, idx) => {
                const picked = activeMcqSession.answers?.[idx];
                const isOk = picked === q.correctIndex;
                return (
                  <div key={q.questionId || idx} className={`p-review-item ${isOk ? "ok" : "bad"}`}>
                    <div className="review-head">
                      <strong>Q{idx + 1}. {q.question}</strong>
                      <span className={isOk ? "pass" : "fail"}>
                        {isOk ? <><CheckCircle2 size={14} /> Correct</> : <><XCircle size={14} /> Incorrect</>}
                      </span>
                    </div>
                    <p className="review-meta">
                      Your Answer: <strong>{picked >= 0 ? q.options?.[picked] : "Unanswered"}</strong> • Correct Answer: <strong className="pass">{q.options?.[q.correctIndex]}</strong>
                    </p>
                    {q.explanation && <small>{q.explanation}</small>}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ===== CODING PROBLEM CATALOG ===== */}
        {view === "coding-list" && (
          <section className="practice-panel">
            <div className="panel-head-row">
              <div>
                <h2>Coding Practice</h2>
                <p>Select a problem to solve in Java, Python, C++, or JavaScript.</p>
              </div>
              <button type="button" className="p-secondary-btn" onClick={() => setView("home")}>
                <ArrowLeft size={15} /> Back
              </button>
            </div>

            <div className="topics-grid">
              {codingProblems.map((prob) => (
                <div key={prob.id} className="topic-card">
                  <div className="panel-head-row">
                    <h4>{prob.title}</h4>
                    <span className={`diff-tag ${String(prob.difficulty).toLowerCase()}`}>
                      {prob.difficulty}
                    </span>
                  </div>
                  <p>{prob.topic}</p>
                  <button
                    type="button"
                    className="p-primary-btn small"
                    onClick={() => handleOpenCodingProblem(prob)}
                  >
                    Solve Problem <ArrowRight size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ===== ACTIVE CODING PRACTICE ===== */}
        {view === "coding-active" && codingSession && activeProblem && (
          <section className="practice-coding-layout">
            <div className="practice-panel">
              <div className="panel-head-row">
                <div>
                  <h2>{activeProblem.title}</h2>
                  <span className="diff-tag medium">{activeProblem.difficulty}</span>
                </div>
                <button type="button" className="p-secondary-btn" onClick={openCodingList}>
                  <ArrowLeft size={15} /> Problems
                </button>
              </div>
              <p className="p-prob-desc">{activeProblem.question}</p>
              {activeProblem.constraints?.length > 0 && (
                <div className="p-constraints">
                  <strong>Constraints</strong>
                  <ul>{activeProblem.constraints.map((c, i) => <li key={i}>{c}</li>)}</ul>
                </div>
              )}
              {codingSession.status === "completed" && codingSession.executionSummary && (
                <div className="p-ai-box">
                  <h3><Trophy size={16} /> Submission Result ({codingSession.executionSummary.score}/100)</h3>
                  <p>
                    Passed {codingSession.executionSummary.passedTests}/{codingSession.executionSummary.totalTests} hidden test cases • {codingSession.executionSummary.executionStatus}
                  </p>
                  <p>{codingSession.aiFeedback?.overallPerformance}</p>
                </div>
              )}
            </div>

            <div className="practice-coding-right">
              <div className="p-coding-bar">
                <div className="pill-options">
                  {CODING_LANGS.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      className={`pill-opt ${codingLang === l.id ? "active" : ""}`}
                      onClick={() => handleSwitchCodingLang(l.id)}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
                <div className="p-coding-btns">
                  <button
                    type="button"
                    className="p-secondary-btn"
                    disabled={codingBusy}
                    onClick={() => handleRunPracticeCode(false)}
                  >
                    <Play size={14} /> Run Code
                  </button>
                  <button
                    type="button"
                    className="p-primary-btn"
                    disabled={codingBusy || codingSession.status === "completed"}
                    onClick={handleSubmitPracticeCode}
                  >
                    <Send size={14} /> {codingSession.status === "completed" ? "Submitted" : "Submit Code"}
                  </button>
                </div>
              </div>

              <CodeEditor
                value={codeValue}
                language={codingLang}
                onChange={setCodeValue}
                readOnly={codingSession.status === "completed"}
              />

              <CodingResultsPanel
                submission={codingRunResult}
                running={codingBusy}
                runningAction={codingAction}
                customStdin={customStdin}
                onCustomStdinChange={setCustomStdin}
                onRunCustomInput={() => handleRunPracticeCode(true)}
                onRunCode={() => handleRunPracticeCode(false)}
              />
            </div>
          </section>
        )}

        {/* ===== AI PERSONALIZED RECOMMENDATIONS ===== */}
        {view === "personalized" && (
          <section className="practice-panel">
            <div className="panel-head-row">
              <div>
                <h2>AI Personalized Practice</h2>
                <p>Recommendations based strictly on your real MongoDB practice history.</p>
              </div>
              <button type="button" className="p-secondary-btn" onClick={() => setView("home")}>
                <ArrowLeft size={15} /> Back
              </button>
            </div>

            <div className="topics-grid">
              {(recommendations?.recommendations || []).map((rec) => (
                <div key={rec.topic} className="topic-card">
                  <h4><Target size={15} /> {rec.topic}</h4>
                  <p>{rec.reason}</p>
                  <div className="topic-meta">
                    <span>Suggested: {rec.suggestedDifficulty}</span>
                    {rec.accuracyPct !== null && <span>{rec.accuracyPct}% accuracy</span>}
                  </div>
                  <button
                    type="button"
                    className="p-primary-btn small"
                    onClick={() =>
                      handleStartMcq({
                        topic: rec.topic,
                        difficulty: rec.suggestedDifficulty,
                        questionCount: 10,
                        practiceType: "personalized",
                      })
                    }
                  >
                    Practice {rec.topic} <ArrowRight size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ===== PRACTICE HISTORY ===== */}
        {view === "history" && (
          <section className="practice-panel">
            <div className="panel-head-row">
              <div>
                <h2>Practice History</h2>
                <p>Your past MCQ and Coding practice sessions.</p>
              </div>
              <button type="button" className="p-secondary-btn" onClick={() => setView("home")}>
                <ArrowLeft size={15} /> Back
              </button>
            </div>

            <div className="p-filter-bar">
              <select
                value={histType}
                onChange={(e) => {
                  setHistType(e.target.value);
                  loadHistory({ type: e.target.value });
                }}
                className="p-select"
              >
                <option value="all">All Types</option>
                <option value="mcq">MCQ Practice</option>
                <option value="coding">Coding Practice</option>
                <option value="personalized">Personalized</option>
              </select>
              <select
                value={histDiff}
                onChange={(e) => {
                  setHistDiff(e.target.value);
                  loadHistory({ difficulty: e.target.value });
                }}
                className="p-select"
              >
                <option value="all">All Difficulties</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
                <option value="Mixed">Mixed</option>
              </select>
              <select
                value={histTopic}
                onChange={(e) => {
                  setHistTopic(e.target.value);
                  loadHistory({ topic: e.target.value });
                }}
                className="p-select"
              >
                <option value="all">All Topics</option>
                {topics.map((t) => (
                  <option key={t.id} value={t.name}>{t.name}</option>
                ))}
              </select>
            </div>

            {historyList.length === 0 ? (
              <div className="p-empty-state">No practice sessions found yet. Start practicing to build your history!</div>
            ) : (
              <div className="p-history-table-wrap">
                <table className="p-history-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Topic</th>
                      <th>Difficulty</th>
                      <th>Score</th>
                      <th>Accuracy</th>
                      <th>Date</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historyList.map((s) => (
                      <tr key={s.sessionId}>
                        <td className="cap">{s.practiceType}</td>
                        <td>{s.topic}</td>
                        <td>{s.difficulty}</td>
                        <td><strong>{s.score}%</strong></td>
                        <td>{s.accuracyPct}%</td>
                        <td>{new Date(s.completedAt).toLocaleDateString()}</td>
                        <td>
                          <button
                            type="button"
                            className="p-link-btn"
                            onClick={() => handleOpenHistorySession(s.sessionId)}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* ===== MY PROGRESS & LEADERBOARD METRICS ===== */}
        {view === "progress" && (
          <section className="practice-panel">
            <div className="panel-head-row">
              <div>
                <h2>My Progress &amp; Leaderboard Metrics</h2>
                <p>Computed strictly from your real MongoDB practice activity.</p>
              </div>
              <button type="button" className="p-secondary-btn" onClick={() => setView("home")}>
                <ArrowLeft size={15} /> Back
              </button>
            </div>

            <div className="p-kpi-strip">
              <div className="p-kpi"><small>Sessions</small><strong>{progressData?.summary?.completedSessions ?? 0}</strong></div>
              <div className="p-kpi"><small>MCQ Accuracy</small><strong>{progressData?.summary?.overallMcqAccuracy ?? 0}%</strong></div>
              <div className="p-kpi"><small>Coding Success</small><strong>{progressData?.summary?.codingSuccessRate ?? 0}%</strong></div>
              <div className="p-kpi"><small><Flame size={12} /> Streak</small><strong>{progressData?.summary?.currentStreak ?? 0}d</strong></div>
              <div className="p-kpi"><small>Strongest</small><strong className="sm">{progressData?.summary?.strongestTopic || "N/A"}</strong></div>
              <div className="p-kpi"><small>Total Points</small><strong>{progressData?.summary?.totalPoints ?? 0}</strong></div>
            </div>

            <div className="p-charts-grid">
              <div className="p-chart-card">
                <h3>Daily Practice Activity</h3>
                {(progressData?.dailyActivity || []).length > 0 ? (
                  <ResponsiveContainer width="100%" height={230}>
                    <LineChart data={progressData.dailyActivity}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                      <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                      <Tooltip />
                      <Line type="monotone" dataKey="avgScore" stroke="#a855f7" strokeWidth={3} name="Avg Score %" />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="p-empty-state">Complete a practice session to populate daily activity.</div>
                )}
              </div>

              <div className="p-chart-card">
                <h3>Topic-wise Performance (%)</h3>
                {(progressData?.topicPerformance || []).length > 0 ? (
                  <ResponsiveContainer width="100%" height={230}>
                    <BarChart data={progressData.topicPerformance}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="topic" stroke="#94a3b8" fontSize={11} />
                      <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={11} />
                      <Tooltip />
                      <Bar dataKey="accuracyPct" radius={[6, 6, 0, 0]}>
                        {progressData.topicPerformance.map((_, idx) => (
                          <Cell key={idx} fill={idx % 2 === 0 ? "#8b5cf6" : "#06b6d4"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="p-empty-state">Practice topics to compare your accuracy here.</div>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
