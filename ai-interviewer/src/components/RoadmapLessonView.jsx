import { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Code2,
  Eye,
  Lightbulb,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
} from "lucide-react";

export default function RoadmapLessonView({
  roadmap,
  activeTopic,
  lesson,
  lessonLoading,
  lessonError,
  aiNotice,
  updatingTopicId,
  onSelectTopic,
  onBackToOverview,
  onRefreshLesson,
  onToggleComplete,
}) {
  const topics = Array.isArray(roadmap?.topics) ? roadmap.topics : [];
  const currentIndex = topics.findIndex((t) => t.topicId === activeTopic?.topicId);
  const prevTopic = currentIndex > 0 ? topics[currentIndex - 1] : null;
  const nextTopic =
    currentIndex >= 0 && currentIndex < topics.length - 1
      ? topics[currentIndex + 1]
      : null;

  const isCompleted = activeTopic?.status === "completed";
  const busy = updatingTopicId === activeTopic?.topicId;

  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [checkedQuiz, setCheckedQuiz] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  const mcqs = Array.isArray(lesson?.mcqs) ? lesson.mcqs : [];
  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = mcqs.reduce(
    (sum, q, idx) =>
      selectedAnswers[idx] === q.correctIndex ? sum + 1 : sum,
    0
  );

  return (
    <div className="rm-lesson-layout">
      {/* Sidebar: All Roadmap Lessons */}
      <aside className="rm-lesson-sidebar" aria-label="Roadmap Lessons">
        <button
          type="button"
          className="rm-sidebar-back"
          onClick={onBackToOverview}
        >
          <ArrowLeft size={14} />
          <span>All Topics Overview</span>
        </button>

        <div className="rm-sidebar-progress">
          <div className="rm-sidebar-progress-head">
            <span>Roadmap Progress</span>
            <strong>{roadmap?.overallProgressPct ?? 0}%</strong>
          </div>
          <div className="rm-mini-track">
            <div
              className="rm-mini-fill"
              style={{ width: `${roadmap?.overallProgressPct ?? 0}%` }}
            />
          </div>
          <small>
            {roadmap?.completedCount ?? 0} of {topics.length} completed
          </small>
        </div>

        <ul className="rm-sidebar-list">
          {topics.map((topic) => {
            const active = topic.topicId === activeTopic?.topicId;
            const done = topic.status === "completed";
            const inProg = topic.status === "in_progress";
            return (
              <li key={topic.topicId}>
                <button
                  type="button"
                  className={`rm-sidebar-item ${active ? "is-active" : ""} ${
                    done ? "is-done" : inProg ? "is-progress" : ""
                  }`}
                  onClick={() => onSelectTopic(topic.topicId)}
                >
                  <span className="rm-sidebar-status-icon" aria-hidden="true">
                    {done ? (
                      <CheckCircle2 size={15} />
                    ) : inProg ? (
                      <Play size={13} />
                    ) : (
                      <Circle size={13} />
                    )}
                  </span>
                  <div className="rm-sidebar-item-text">
                    <strong>
                      {topic.order}. {topic.name}
                    </strong>
                    <small>
                      {topic.level} •{" "}
                      {done
                        ? "Completed"
                        : inProg
                        ? "In Progress"
                        : "Pending"}
                    </small>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* Main Readable Lesson Content */}
      <article className="rm-lesson-main">
        <header className="rm-lesson-header">
          <div>
            <div className="rm-lesson-badges">
              <span
                className={`rm-level-badge ${String(
                  activeTopic?.level || "beginner"
                ).toLowerCase()}`}
              >
                {activeTopic?.level || "Beginner"}
              </span>
              <span
                className={`rm-status-pill ${
                  isCompleted
                    ? "done"
                    : activeTopic?.status === "in_progress"
                    ? "active"
                    : "pending"
                }`}
              >
                {isCompleted
                  ? "Completed"
                  : activeTopic?.status === "in_progress"
                  ? "In Progress"
                  : "Pending"}
              </span>
              {lesson && (
                <span className="rm-source-pill">
                  <Sparkles size={11} />
                  {lesson.generatedWithAI
                    ? "Generated by Gemini AI"
                    : "Verified Reference Lesson"}
                </span>
              )}
            </div>
            <h1>
              {activeTopic?.order ? `${activeTopic.order}. ` : ""}
              {activeTopic?.name || "Lesson"}
            </h1>
            {activeTopic?.dailyTarget && (
              <p className="rm-lesson-target">{activeTopic.dailyTarget}</p>
            )}
          </div>

          <button
            type="button"
            className="rm-action-btn secondary"
            disabled={lessonLoading}
            onClick={() => onRefreshLesson(activeTopic?.topicId)}
          >
            <RefreshCw size={14} className={lessonLoading ? "rm-spin" : ""} />
            <span>Regenerate with AI</span>
          </button>
        </header>

        {aiNotice && !lessonLoading && (
          <div className="rm-ai-notice" role="status">
            <AlertCircle size={15} />
            <span>{aiNotice}</span>
          </div>
        )}

        {lessonError && (
          <div className="rm-error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{lessonError}</span>
          </div>
        )}

        {lessonLoading ? (
          <div className="rm-loading-box" role="status">
            <Loader2 size={24} className="rm-spin" />
            <span>
              Preparing your complete study lesson for{" "}
              <strong>{activeTopic?.name}</strong>...
            </span>
          </div>
        ) : !lesson ? (
          <div className="rm-empty-box">
            <BookOpen size={28} />
            <h3>Unable to load lesson content</h3>
            <p>Click below to retry loading study material for this topic.</p>
            <button
              type="button"
              className="rm-generate-btn"
              onClick={() => onRefreshLesson(activeTopic?.topicId)}
            >
              <RefreshCw size={15} />
              <span>Retry Loading Lesson</span>
            </button>
          </div>
        ) : (
          <div className="rm-lesson-content">
            {/* Introduction */}
            <section className="rm-content-block">
              <h2>
                <BookOpen size={17} /> Introduction
              </h2>
              <p>{lesson.introduction}</p>
            </section>

            {/* Detailed Concept Sections */}
            {(lesson.sections || []).map((sec, idx) => (
              <section key={idx} className="rm-content-block rm-concept-card">
                <h2>{sec.heading}</h2>
                {sec.definition && (
                  <div className="rm-definition-box">
                    <small>Definition</small>
                    <p>{sec.definition}</p>
                  </div>
                )}
                {sec.explanation && <p>{sec.explanation}</p>}
                {sec.example && (
                  <div className="rm-example-box">
                    <small>Example</small>
                    <p>{sec.example}</p>
                  </div>
                )}
                {sec.keyPoints?.length > 0 && (
                  <ul className="rm-key-list">
                    {sec.keyPoints.map((pt, pIdx) => (
                      <li key={pIdx}>{pt}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}

            {/* Formulas or Syntax */}
            {lesson.formulasOrSyntax?.length > 0 && (
              <section className="rm-content-block">
                <h2>
                  <Code2 size={17} /> Important Formulas &amp; Syntax
                </h2>
                <div className="rm-formula-list">
                  {lesson.formulasOrSyntax.map((item, idx) => (
                    <div key={idx} className="rm-formula-card">
                      <strong>{item.label}</strong>
                      <pre>
                        <code>{item.code}</code>
                      </pre>
                      {item.note && <small>{item.note}</small>}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Practical Applications & Key Takeaways */}
            <div className="rm-two-col-blocks">
              {lesson.practicalApplications?.length > 0 && (
                <section className="rm-content-block">
                  <h2>Practical Applications</h2>
                  <ul className="rm-key-list">
                    {lesson.practicalApplications.map((app, i) => (
                      <li key={i}>{app}</li>
                    ))}
                  </ul>
                </section>
              )}

              {lesson.keyTakeaways?.length > 0 && (
                <section className="rm-content-block">
                  <h2>Key Takeaways</h2>
                  <ul className="rm-key-list">
                    {lesson.keyTakeaways.map((tk, i) => (
                      <li key={i}>{tk}</li>
                    ))}
                  </ul>
                </section>
              )}
            </div>

            {/* Interactive 5-MCQ Quick Check */}
            {mcqs.length > 0 && (
              <section className="rm-content-block rm-quiz-section">
                <div className="rm-quiz-head">
                  <h2>Quick Check ({mcqs.length} MCQs)</h2>
                  {checkedQuiz && (
                    <span className="rm-quiz-score">
                      Score: {correctCount}/{mcqs.length}
                    </span>
                  )}
                </div>

                <div className="rm-quiz-list">
                  {mcqs.map((q, qIdx) => {
                    const picked = selectedAnswers[qIdx];
                    const isRight = picked === q.correctIndex;
                    return (
                      <div key={qIdx} className="rm-quiz-card">
                        <p className="rm-quiz-q">
                          <strong>Q{qIdx + 1}.</strong> {q.question}
                        </p>
                        <div className="rm-quiz-options">
                          {(q.options || []).map((opt, oIdx) => {
                            const selected = picked === oIdx;
                            let stateClass = "";
                            if (checkedQuiz) {
                              if (oIdx === q.correctIndex) stateClass = "is-correct";
                              else if (selected && oIdx !== q.correctIndex)
                                stateClass = "is-wrong";
                            } else if (selected) {
                              stateClass = "is-selected";
                            }
                            return (
                              <button
                                key={oIdx}
                                type="button"
                                className={`rm-quiz-opt ${stateClass}`}
                                onClick={() => {
                                  if (checkedQuiz) return;
                                  setSelectedAnswers((prev) => ({
                                    ...prev,
                                    [qIdx]: oIdx,
                                  }));
                                }}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {checkedQuiz && (
                          <div
                            className={`rm-quiz-exp ${
                              isRight ? "is-correct" : "is-wrong"
                            }`}
                          >
                            <strong>
                              {isRight ? "Correct!" : "Incorrect."}
                            </strong>{" "}
                            {q.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="rm-quiz-actions">
                  {checkedQuiz ? (
                    <button
                      type="button"
                      className="rm-action-btn secondary"
                      onClick={() => {
                        setSelectedAnswers({});
                        setCheckedQuiz(false);
                      }}
                    >
                      Retry Quiz
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="rm-action-btn primary"
                      disabled={answeredCount === 0}
                      onClick={() => setCheckedQuiz(true)}
                    >
                      Check Answers ({answeredCount}/{mcqs.length})
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* Short Practice Exercise */}
            {lesson.practiceExercise?.prompt && (
              <section className="rm-content-block rm-exercise-card">
                <h2>
                  <Lightbulb size={17} /> Practice Exercise:{" "}
                  {lesson.practiceExercise.title || activeTopic?.name}
                </h2>
                <p>{lesson.practiceExercise.prompt}</p>
                <div className="rm-exercise-btns">
                  {lesson.practiceExercise.hint && (
                    <button
                      type="button"
                      className="rm-action-btn secondary"
                      onClick={() => setShowHint((prev) => !prev)}
                    >
                      <Lightbulb size={14} />
                      <span>{showHint ? "Hide Hint" : "Show Hint"}</span>
                    </button>
                  )}
                  {lesson.practiceExercise.sampleSolution && (
                    <button
                      type="button"
                      className="rm-action-btn secondary"
                      onClick={() => setShowSolution((prev) => !prev)}
                    >
                      <Eye size={14} />
                      <span>
                        {showSolution ? "Hide Sample Solution" : "Show Sample Solution"}
                      </span>
                    </button>
                  )}
                </div>
                {showHint && (
                  <div className="rm-hint-box">
                    <strong>Hint:</strong> {lesson.practiceExercise.hint}
                  </div>
                )}
                {showSolution && (
                  <pre className="rm-solution-box">
                    <code>{lesson.practiceExercise.sampleSolution}</code>
                  </pre>
                )}
              </section>
            )}
          </div>
        )}

        {/* Bottom Lesson Controls */}
        <footer className="rm-lesson-footer">
          <button
            type="button"
            className="rm-action-btn secondary"
            disabled={!prevTopic || lessonLoading}
            onClick={() => prevTopic && onSelectTopic(prevTopic.topicId)}
          >
            <ArrowLeft size={15} />
            <span>
              {prevTopic ? `Previous: ${prevTopic.name}` : "Previous Lesson"}
            </span>
          </button>

          <button
            type="button"
            className={`rm-action-btn ${isCompleted ? "ghost" : "primary"}`}
            disabled={busy || !activeTopic}
            onClick={() =>
              activeTopic &&
              onToggleComplete(
                activeTopic.topicId,
                isCompleted ? "pending" : "completed"
              )
            }
          >
            <CheckCircle2 size={15} />
            <span>
              {isCompleted ? "Lesson Completed" : "Mark as Completed"}
            </span>
          </button>

          <button
            type="button"
            className="rm-action-btn secondary"
            disabled={!nextTopic || lessonLoading}
            onClick={() => nextTopic && onSelectTopic(nextTopic.topicId)}
          >
            <span>
              {nextTopic ? `Next: ${nextTopic.name}` : "Next Lesson"}
            </span>
            <ArrowRight size={15} />
          </button>
        </footer>
      </article>
    </div>
  );
}
