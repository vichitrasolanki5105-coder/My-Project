import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Brain,
  Calendar,
  CheckCircle2,
  Code2,
  Compass,
  LayoutDashboard,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import {
  continueRoadmapLessonApi,
  generateRoadmapApi,
  getRoadmapApi,
  getRoadmapLessonApi,
  updateRoadmapTopicApi,
} from "../utils/api";
import RoadmapLessonView from "../components/RoadmapLessonView";
import "./LearningRoadmap.css";

const LEVEL_FILTERS = ["All", "Beginner", "Intermediate", "Advanced"];

export default function LearningRoadmap({
  autoContinue = false,
  onBackHome,
  onOpenPractice,
  onOpenMockInterview,
  onOpenLeaderboard,
  onOpenDashboard,
  onAuthExpired,
}) {
  const [roadmap, setRoadmap] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [updatingTopicId, setUpdatingTopicId] = useState("");
  const [levelFilter, setLevelFilter] = useState("All");
  const [error, setError] = useState("");

  // Active Lesson Reader state
  const [activeTopicId, setActiveTopicId] = useState("");
  const [activeLesson, setActiveLesson] = useState(null);
  const [lessonLoading, setLessonLoading] = useState(false);
  const [lessonError, setLessonError] = useState("");
  const [aiNotice, setAiNotice] = useState("");

  const openTopicLesson = useCallback(
    async (topicId, refresh = false) => {
      if (!topicId) return;
      setActiveTopicId(topicId);
      setLessonLoading(true);
      setLessonError("");
      setAiNotice("");
      try {
        const res = await getRoadmapLessonApi(topicId, refresh);
        if (res?.roadmap) {
          setRoadmap(res.roadmap);
        }
        setActiveLesson(res?.lesson || res?.topic?.lessonContent || null);
        setAiNotice(res?.aiNotice || "");
      } catch (err) {
        if (err?.status === 401 && onAuthExpired) {
          onAuthExpired();
          return;
        }
        setLessonError(err?.message || "Failed to load lesson content.");
      } finally {
        setLessonLoading(false);
      }
    },
    [onAuthExpired]
  );

  const handleContinueLearning = useCallback(async () => {
    setError("");
    setLessonLoading(true);
    try {
      const res = await continueRoadmapLessonApi();
      if (res?.roadmap) {
        setRoadmap(res.roadmap);
      }
      if (res?.exists && res?.topic?.topicId) {
        await openTopicLesson(res.topic.topicId, false);
      } else {
        setLessonLoading(false);
      }
    } catch (err) {
      setLessonLoading(false);
      if (err?.status === 401 && onAuthExpired) {
        onAuthExpired();
        return;
      }
      setError(err?.message || "Unable to resume your learning roadmap.");
    }
  }, [onAuthExpired, openTopicLesson]);

  useEffect(() => {
    let active = true;
    getRoadmapApi()
      .then(async (res) => {
        if (!active) return;
        setAnalysis(res?.analysis || null);
        setRoadmap(res?.roadmap || null);

        // Auto-open last unfinished lesson when navigating via Dashboard "Continue Learning"
        if (autoContinue && res?.exists && res?.roadmap?.topics?.length > 0) {
          const contRes = await continueRoadmapLessonApi().catch(() => null);
          if (!active) return;
          if (contRes?.exists && contRes?.topic?.topicId) {
            await openTopicLesson(contRes.topic.topicId, false);
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        if (err?.status === 401 && onAuthExpired) {
          onAuthExpired();
          return;
        }
        setError(err?.message || "Failed to load your learning roadmap.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [autoContinue, onAuthExpired, openTopicLesson]);

  const handleGenerate = async () => {
    if (generating) return;
    setGenerating(true);
    setError("");
    try {
      const res = await generateRoadmapApi();
      setRoadmap(res?.roadmap || null);
      setAnalysis(res?.roadmap?.analysis || analysis);
    } catch (err) {
      if (err?.status === 401 && onAuthExpired) {
        onAuthExpired();
        return;
      }
      setError(err?.message || "Failed to generate learning roadmap.");
    } finally {
      setGenerating(false);
    }
  };

  const handleTopicStatus = async (topicId, status) => {
    if (updatingTopicId) return;
    setUpdatingTopicId(topicId);
    setError("");
    try {
      const res = await updateRoadmapTopicApi(topicId, { status });
      if (res?.roadmap) {
        setRoadmap(res.roadmap);
      }
    } catch (err) {
      if (err?.status === 401 && onAuthExpired) {
        onAuthExpired();
        return;
      }
      setError(err?.message || "Failed to update topic progress.");
    } finally {
      setUpdatingTopicId("");
    }
  };

  const filteredTopics = useMemo(() => {
    const list = Array.isArray(roadmap?.topics) ? roadmap.topics : [];
    if (levelFilter === "All") return list;
    return list.filter((t) => t.level === levelFilter);
  }, [levelFilter, roadmap]);

  const activeTopic = useMemo(() => {
    if (!activeTopicId || !Array.isArray(roadmap?.topics)) return null;
    return roadmap.topics.find((t) => t.topicId === activeTopicId) || null;
  }, [activeTopicId, roadmap]);

  const activeAnalysis = roadmap?.analysis || analysis;

  return (
    <div className="rm-page">
      <div className="rm-shell">
        <header className="rm-topbar">
          <button type="button" className="rm-brand-btn" onClick={onBackHome}>
            <Brain size={21} />
            <span>InterviewAI</span>
          </button>

          <nav className="rm-nav" aria-label="Roadmap Navigation">
            <button type="button" onClick={onBackHome}>Home</button>
            {onOpenPractice && (
              <button type="button" onClick={onOpenPractice}>Practice</button>
            )}
            <button type="button" onClick={onOpenMockInterview}>Mock Interview</button>
            <button
              type="button"
              className="active"
              onClick={() => setActiveTopicId("")}
            >
              Learning Roadmap
            </button>
            {onOpenLeaderboard && (
              <button type="button" onClick={onOpenLeaderboard}>Leaderboard</button>
            )}
            <button type="button" onClick={onOpenDashboard}>
              <LayoutDashboard size={14} /> Dashboard
            </button>
          </nav>

          <button
            type="button"
            className="rm-back-btn"
            onClick={() => {
              if (activeTopicId) setActiveTopicId("");
              else onBackHome();
            }}
          >
            <ArrowLeft size={15} /> {activeTopicId ? "Overview" : "Back"}
          </button>
        </header>

        {!activeTopicId && (
          <section className="rm-hero">
            <span className="rm-kicker">
              <Compass size={13} />
              AI-BASED PERSONALIZED LEARNING ROADMAP
            </span>
            <h1>Your Interview Preparation Roadmap</h1>
            <p>
              Tailored from your real Mock Interview and Practice Mode results using Gemini AI. Open any topic for beginner-friendly lessons, examples, 5 MCQs, and exercises.
            </p>
          </section>
        )}

        {error && (
          <div className="rm-error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="rm-loading-box" role="status">
            <Loader2 size={24} className="rm-spin" />
            <span>Analyzing your performance and loading roadmap...</span>
          </div>
        ) : activeTopicId && activeTopic ? (
          <RoadmapLessonView
            key={activeTopic.topicId}
            roadmap={roadmap}
            activeTopic={activeTopic}
            lesson={activeLesson}
            lessonLoading={lessonLoading}
            lessonError={lessonError}
            aiNotice={aiNotice}
            updatingTopicId={updatingTopicId}
            onSelectTopic={(id) => openTopicLesson(id, false)}
            onBackToOverview={() => setActiveTopicId("")}
            onRefreshLesson={(id) => openTopicLesson(id, true)}
            onToggleComplete={handleTopicStatus}
          />
        ) : (
          <>
            {/* Top Progress & Generate Bar */}
            <section className="rm-progress-card">
              <div className="rm-progress-top">
                <div>
                  <h2>
                    Overall Roadmap Progress:{" "}
                    <span>{roadmap?.overallProgressPct ?? 0}%</span>
                  </h2>
                  <p>
                    {roadmap
                      ? `${roadmap.completedCount || 0} completed • ${
                          roadmap.pendingCount || 0
                        } pending • Role: ${roadmap.targetRole}`
                      : activeAnalysis?.hasHistory
                      ? "Your history is ready — generate a personalized roadmap now."
                      : "No interview history yet — generate a starter roadmap to begin."}
                  </p>
                </div>

                <div className="rm-progress-actions">
                  {roadmap?.topics?.length > 0 && (
                    <button
                      type="button"
                      className="rm-generate-btn"
                      onClick={handleContinueLearning}
                    >
                      <Play size={15} />
                      <span>Continue Learning</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className={
                      roadmap?.topics?.length > 0
                        ? "rm-action-btn secondary"
                        : "rm-generate-btn"
                    }
                    disabled={generating}
                    onClick={handleGenerate}
                  >
                    {generating ? (
                      <Loader2 size={16} className="rm-spin" />
                    ) : roadmap ? (
                      <RefreshCw size={15} />
                    ) : (
                      <Sparkles size={16} />
                    )}
                    <span>
                      {generating
                        ? "Generating Roadmap..."
                        : roadmap
                        ? "Refresh AI Roadmap"
                        : "Generate My Roadmap"}
                    </span>
                  </button>
                </div>
              </div>

              <div className="rm-progress-track">
                <div
                  className="rm-progress-fill"
                  style={{ width: `${roadmap?.overallProgressPct ?? 0}%` }}
                />
              </div>
            </section>

            {/* AI Performance Analysis */}
            {activeAnalysis && (
              <section className="rm-analysis-grid" aria-label="AI Performance Analysis">
                <div className="rm-stat-card pass">
                  <small>Strong Topics</small>
                  <strong>
                    {activeAnalysis.strongTopics?.length > 0
                      ? activeAnalysis.strongTopics.join(", ")
                      : "None identified yet"}
                  </strong>
                </div>
                <div className="rm-stat-card fail">
                  <small>Weak Topics</small>
                  <strong>
                    {activeAnalysis.weakTopics?.length > 0
                      ? activeAnalysis.weakTopics.join(", ")
                      : "No weak topics flagged"}
                  </strong>
                </div>
                <div className="rm-stat-card warn">
                  <small>Needs Improvement</small>
                  <strong>
                    {activeAnalysis.needsImprovement?.length > 0
                      ? activeAnalysis.needsImprovement.join(", ")
                      : "Practice more topics"}
                  </strong>
                </div>
                <div className="rm-stat-card info">
                  <small>Frequently Incorrect</small>
                  <strong>
                    {activeAnalysis.frequentMistakes?.length > 0
                      ? activeAnalysis.frequentMistakes.slice(0, 3).join(", ")
                      : "No repeated mistakes yet"}
                  </strong>
                </div>
              </section>
            )}

            {/* Personalized AI Recommendations */}
            {activeAnalysis && (
              <section className="rm-rec-strip" aria-label="AI Recommendations">
                <div className="rm-rec-item">
                  <Target size={16} />
                  <div>
                    <small>Study Next</small>
                    <strong>{activeAnalysis.nextTopic || "Foundations"}</strong>
                  </div>
                </div>
                <div className="rm-rec-item">
                  <RotateCcw size={16} />
                  <div>
                    <small>Topic to Revise</small>
                    <strong>{activeAnalysis.reviseTopic || "Core CS"}</strong>
                  </div>
                </div>
                <div className="rm-rec-item">
                  <Code2 size={16} />
                  <div>
                    <small>Coding Focus</small>
                    <strong>{activeAnalysis.codingFocus || "Arrays & Logic"}</strong>
                  </div>
                </div>
                <div className="rm-rec-item">
                  <Sparkles size={16} />
                  <div>
                    <small>Top Priority</small>
                    <strong>{activeAnalysis.attentionArea || "Consistency"}</strong>
                  </div>
                </div>
              </section>
            )}

            {/* Topic-Wise Roadmap */}
            {!roadmap || !roadmap.topics?.length ? (
              <div className="rm-empty-box">
                <BookOpen size={30} />
                <h3>Ready to Build Your Personalized Plan</h3>
                <p>
                  Click <strong>Generate My Roadmap</strong> to create a structured Beginner → Intermediate → Advanced learning plan based on your real Mock Interview and Practice Mode performance.
                </p>
                <button
                  type="button"
                  className="rm-generate-btn"
                  disabled={generating}
                  onClick={handleGenerate}
                >
                  <Sparkles size={16} />
                  <span>Generate My Roadmap</span>
                </button>
              </div>
            ) : (
              <>
                <div className="rm-filter-bar">
                  {LEVEL_FILTERS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      className={`rm-filter-btn ${
                        levelFilter === lvl ? "active" : ""
                      }`}
                      onClick={() => setLevelFilter(lvl)}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>

                <div className="rm-topics-grid">
                  {filteredTopics.map((topic) => {
                    const isDone = topic.status === "completed";
                    const isActive = topic.status === "in_progress";
                    const busy = updatingTopicId === topic.topicId;
                    return (
                      <article
                        key={topic.topicId}
                        className={`rm-topic-card ${
                          isDone ? "done" : isActive ? "active" : ""
                        }`}
                      >
                        <div className="rm-topic-head">
                          <span
                            className={`rm-level-badge ${String(
                              topic.level
                            ).toLowerCase()}`}
                          >
                            {topic.level}
                          </span>
                          <span
                            className={`rm-status-pill ${
                              isDone ? "done" : isActive ? "active" : "pending"
                            }`}
                          >
                            {isDone
                              ? "Completed"
                              : isActive
                              ? "In Progress"
                              : "Pending"}
                          </span>
                        </div>

                        <h3>
                          {topic.order}. {topic.name}
                        </h3>

                        {topic.sourceAccuracyPct !== null &&
                          topic.sourceAccuracyPct !== undefined && (
                            <small className="rm-acc-note">
                              Observed accuracy: {topic.sourceAccuracyPct}%
                            </small>
                          )}

                        <div className="rm-topic-progress">
                          <div className="rm-mini-track">
                            <div
                              className="rm-mini-fill"
                              style={{
                                width: `${isDone ? 100 : topic.progressPct || 0}%`,
                              }}
                            />
                          </div>
                          <span>{isDone ? 100 : topic.progressPct || 0}%</span>
                        </div>

                        <p className="rm-daily-target">
                          <Calendar size={13} /> {topic.dailyTarget}
                        </p>

                        {topic.practiceRecommendations?.length > 0 && (
                          <ul className="rm-rec-list">
                            {topic.practiceRecommendations.slice(0, 2).map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        )}

                        <small className="rm-next-topic">
                          Next: <strong>{topic.recommendedNext}</strong>
                        </small>

                        <div className="rm-card-actions">
                          <button
                            type="button"
                            className="rm-action-btn secondary"
                            onClick={() => openTopicLesson(topic.topicId, false)}
                          >
                            <Play size={13} />
                            <span>
                              {isDone
                                ? "Review Lesson"
                                : isActive
                                ? "Continue Learning"
                                : "Start Learning"}
                            </span>
                          </button>

                          <button
                            type="button"
                            className={`rm-action-btn ${
                              isDone ? "ghost" : "primary"
                            }`}
                            disabled={busy}
                            onClick={() =>
                              handleTopicStatus(
                                topic.topicId,
                                isDone ? "pending" : "completed"
                              )
                            }
                          >
                            <CheckCircle2 size={14} />
                            <span>
                              {isDone ? "Completed" : "Mark as Completed"}
                            </span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Daily Learning Targets */}
                {roadmap.dailyPlan?.length > 0 && (
                  <section className="rm-daily-card">
                    <h2>
                      <Calendar size={18} /> Daily Learning Targets
                    </h2>
                    <div className="rm-daily-list">
                      {roadmap.dailyPlan.map((d, i) => (
                        <div key={i} className="rm-daily-row">
                          <span className="rm-day-tag">{d.day}</span>
                          <p>{d.goal}</p>
                          <small>{d.minutes || 40} min</small>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                <div className="rm-bottom-cta">
                  <button
                    type="button"
                    className="rm-action-btn primary"
                    onClick={onOpenPractice}
                  >
                    <span>Go to Practice Mode</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
