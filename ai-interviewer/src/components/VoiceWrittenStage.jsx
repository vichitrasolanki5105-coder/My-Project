import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Brain,
  CheckCircle2,
  FileText,
  Lightbulb,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import StageProgressBar from "./StageProgressBar";
import {
  ensureMicrophonePermission,
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  mapMicrophoneError,
  pickPreferredVoice,
  stopSpeaking,
} from "../utils/speech";
import "./AssessmentStageWorkspace.css";

export default function VoiceWrittenStage({
  assessment,
  onStartQuestion,
  onSubmitAnswer,
  onFinishStage,
  onExitTest,
}) {
  const rawQuestions = assessment?.voiceWritten?.questions;
  const questions = useMemo(
    () => (Array.isArray(rawQuestions) ? rawQuestions : []),
    [rawQuestions]
  );
  const total = questions.length;
  const questionDurationSec =
    Number(assessment?.voiceWritten?.questionDurationSeconds) || 120;

  const [currentIdx, setCurrentIdx] = useState(() => {
    const savedIdx = Number(assessment?.voiceWritten?.currentQuestionIndex);
    if (Number.isInteger(savedIdx) && savedIdx >= 0 && savedIdx < total) {
      return savedIdx;
    }
    const firstOpen = questions.findIndex((q) => !q.answered);
    return firstOpen >= 0 ? firstOpen : 0;
  });

  const [deadlines, setDeadlines] = useState(() => {
    const serverDeadlines = Array.isArray(
      assessment?.voiceWritten?.questionDeadlines
    )
      ? assessment.voiceWritten.questionDeadlines
      : [];
    return Array.from({ length: total }, (_, idx) => {
      if (serverDeadlines[idx]) {
        const ms = new Date(serverDeadlines[idx]).getTime();
        if (Number.isFinite(ms) && ms > 0) return ms;
      }
      return idx === 0 ? Date.now() + questionDurationSec * 1000 : null;
    });
  });

  const [remainingSeconds, setRemainingSeconds] = useState(questionDurationSec);

  const [draftAnswer, setDraftAnswer] = useState(() => {
    const firstOpen = questions.findIndex((q) => !q.answered);
    const startQ = questions[firstOpen >= 0 ? firstOpen : 0];
    return startQ?.answer || "";
  });

  const [usedVoiceForCurrent, setUsedVoiceForCurrent] = useState(false);
  const [typedAfterVoice, setTypedAfterVoice] = useState(false);

  // Audio playback state: "idle" | "playing" | "paused"
  const [ttsState, setTtsState] = useState("idle");
  const [ttsError, setTtsError] = useState("");
  const ttsSupported = isSpeechSynthesisSupported();
  const sttSupported = isSpeechRecognitionSupported();

  // Microphone state: "idle" | "listening" | "paused" | "error"
  const [micState, setMicState] = useState("idle");
  const [micPermission, setMicPermission] = useState("prompt");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [voiceLang, setVoiceLang] = useState("en-US");
  const [voiceError, setVoiceError] = useState("");

  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [finishingStage, setFinishingStage] = useState(false);
  const [actionError, setActionError] = useState("");

  const recognitionRef = useRef(null);
  const startRecognitionRef = useRef(null);
  const restartTimerRef = useRef(null);
  const micDesiredActiveRef = useRef(false);
  const interimRef = useRef("");
  const submittingLockRef = useRef(false);
  const deadlinesRef = useRef(deadlines);
  const expiredIdxRef = useRef(-1);
  const draftAnswerRef = useRef(draftAnswer);
  const usedVoiceRef = useRef(usedVoiceForCurrent);
  const typedAfterVoiceRef = useRef(typedAfterVoice);

  useEffect(() => {
    deadlinesRef.current = deadlines;
  }, [deadlines]);

  useEffect(() => {
    draftAnswerRef.current = draftAnswer;
  }, [draftAnswer]);

  useEffect(() => {
    usedVoiceRef.current = usedVoiceForCurrent;
  }, [usedVoiceForCurrent]);

  useEffect(() => {
    typedAfterVoiceRef.current = typedAfterVoice;
  }, [typedAfterVoice]);

  const formatVwTimer = (secs) => {
    const s = Math.max(0, Math.floor(Number(secs) || 0));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(
      s % 60
    ).padStart(2, "0")}`;
  };

  const currentQuestion = questions[currentIdx] || null;
  const isCurrentAnswered = Boolean(currentQuestion?.answered);
  const allAnswered = questions.length > 0 && questions.every((q) => q.answered);
  const progressPct = total > 0 ? ((currentIdx + 1) / total) * 100 : 0;

  useEffect(() => {
    interimRef.current = interimTranscript;
  }, [interimTranscript]);

  const detachRecognition = useCallback((rec) => {
    if (!rec) return;
    rec.onstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      rec.stop();
    } catch {
      // Ignore stop error
    }
  }, []);

  const stopListening = useCallback(
    ({ commitInterim = true, targetState = "idle" } = {}) => {
      micDesiredActiveRef.current = false;
      if (restartTimerRef.current) {
        clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }

      if (recognitionRef.current) {
        const rec = recognitionRef.current;
        recognitionRef.current = null;
        detachRecognition(rec);
      }

      if (commitInterim && interimRef.current.trim()) {
        const pending = interimRef.current.trim();
        setDraftAnswer((prev) => {
          const clean = String(prev || "").trim();
          return clean ? `${clean} ${pending}` : pending;
        });
        setUsedVoiceForCurrent(true);
      }

      interimRef.current = "";
      setInterimTranscript("");
      setMicState(targetState);
    },
    [detachRecognition]
  );

  // Stop voice and TTS safely on unmount or question change
  useEffect(() => {
    return () => {
      micDesiredActiveRef.current = false;
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      if (recognitionRef.current) detachRecognition(recognitionRef.current);
      stopSpeaking();
    };
  }, [detachRecognition]);

  const speakCurrentQuestion = useCallback(
    (forceReplay = false) => {
      const text = String(currentQuestion?.question || "").trim();
      if (!text || !ttsSupported) return;
      setTtsError("");

      if (forceReplay) {
        stopSpeaking();
      } else if (ttsState === "paused" && window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setTtsState("playing");
        return;
      }

      try {
        window.speechSynthesis.cancel();
        const utterance = new window.SpeechSynthesisUtterance(text);
        utterance.lang = voiceLang;
        const voices = window.speechSynthesis.getVoices();
        const chosen = pickPreferredVoice(voices, voiceLang);
        if (chosen) utterance.voice = chosen;
        utterance.onstart = () => setTtsState("playing");
        utterance.onend = () => setTtsState("idle");
        utterance.onerror = (ev) => {
          if (ev?.error === "canceled" || ev?.error === "interrupted") {
            setTtsState("idle");
            return;
          }
          setTtsState("idle");
          setTtsError("Unable to play question audio in this browser.");
        };
        window.speechSynthesis.speak(utterance);
      } catch {
        setTtsState("idle");
        setTtsError("Text-to-Speech failed to start.");
      }
    },
    [currentQuestion?.question, ttsState, ttsSupported, voiceLang]
  );

  const handlePauseTts = () => {
    if (!ttsSupported) return;
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      setTtsState("paused");
    }
  };

  const handleStopTts = () => {
    stopSpeaking();
    setTtsState("idle");
  };

  const startRecognitionSession = useCallback(() => {
    const SpeechRec = getSpeechRecognitionConstructor();
    if (!SpeechRec) {
      setVoiceError(
        "Speech recognition is not supported in this browser. Type your answer below."
      );
      setMicState("error");
      return;
    }

    if (recognitionRef.current) {
      detachRecognition(recognitionRef.current);
      recognitionRef.current = null;
    }

    const rec = new SpeechRec();
    rec.lang = voiceLang;
    rec.continuous = true;
    rec.interimResults = true;

    rec.onstart = () => {
      setVoiceError("");
      setMicState("listening");
    };

    rec.onresult = (event) => {
      let finalChunk = "";
      let interimChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        const txt = String(res?.[0]?.transcript || "").trim();
        if (!txt) continue;
        if (res.isFinal) finalChunk += (finalChunk ? " " : "") + txt;
        else interimChunk += (interimChunk ? " " : "") + txt;
      }

      if (finalChunk) {
        setDraftAnswer((prev) => {
          const clean = String(prev || "").trim();
          return clean ? `${clean} ${finalChunk}` : finalChunk;
        });
        setUsedVoiceForCurrent(true);
      }
      setInterimTranscript(interimChunk);
    };

    rec.onerror = (event) => {
      const code = String(event?.error || "").toLowerCase();
      if (code === "aborted") return;
      if (code === "not-allowed" || code === "service-not-allowed") {
        setMicPermission("denied");
      }
      setVoiceError(mapMicrophoneError(event));
      micDesiredActiveRef.current = false;
      recognitionRef.current = null;
      setMicState("error");
    };

    rec.onend = () => {
      recognitionRef.current = null;
      if (micDesiredActiveRef.current) {
        restartTimerRef.current = setTimeout(() => {
          if (micDesiredActiveRef.current) startRecognitionRef.current?.();
        }, 250);
      } else {
        setMicState((prev) => (prev === "error" ? prev : "idle"));
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch (err) {
      setVoiceError(mapMicrophoneError(err));
      micDesiredActiveRef.current = false;
      recognitionRef.current = null;
      setMicState("error");
    }
  }, [detachRecognition, voiceLang]);

  useEffect(() => {
    startRecognitionRef.current = startRecognitionSession;
  }, [startRecognitionSession]);

  const handleToggleMic = async () => {
    if (isCurrentAnswered || submittingAnswer || finishingStage) return;
    if (micState === "listening") {
      stopListening({ commitInterim: true, targetState: "idle" });
      return;
    }

    handleStopTts();
    setVoiceError("");
    setActionError("");

    const perm = await ensureMicrophonePermission();
    if (!perm.granted) {
      setMicPermission("denied");
      setVoiceError(perm.error);
      setMicState("error");
      return;
    }

    setMicPermission("granted");
    micDesiredActiveRef.current = true;
    startRecognitionSession();
  };

  const handleSubmitSingleAnswer = async () => {
    if (
      isCurrentAnswered ||
      submittingAnswer ||
      finishingStage ||
      submittingLockRef.current
    ) {
      return;
    }

    const pendingVoice = interimRef.current.trim();
    if (micState === "listening" || pendingVoice) {
      stopListening({ commitInterim: true, targetState: "idle" });
    }
    handleStopTts();

    const combinedAnswer = pendingVoice
      ? draftAnswer.trim()
        ? `${draftAnswer.trim()} ${pendingVoice}`
        : pendingVoice
      : draftAnswer.trim();

    if (!combinedAnswer) {
      setActionError(
        "Please speak with your microphone or type your answer before submitting."
      );
      return;
    }

    submittingLockRef.current = true;
    setSubmittingAnswer(true);
    setActionError("");
    try {
      const answerMethod =
        usedVoiceForCurrent && typedAfterVoice
          ? "mixed"
          : usedVoiceForCurrent
          ? "voice"
          : "text";

      await onSubmitAnswer?.({
        questionIndex: currentQuestion.index ?? currentIdx,
        answer: combinedAnswer,
        answerMethod,
      });
    } catch (err) {
      setActionError(err.message || "Failed to evaluate answer.");
    } finally {
      submittingLockRef.current = false;
      setSubmittingAnswer(false);
    }
  };

  const handleGoNextQuestion = () => {
    stopListening({ commitInterim: false, targetState: "idle" });
    handleStopTts();
    setActionError("");
    setVoiceError("");
    if (currentIdx < total - 1) {
      const nextIndex = currentIdx + 1;
      setCurrentIdx(nextIndex);
      setDraftAnswer(questions[nextIndex]?.answer || "");
      setUsedVoiceForCurrent(false);
      setTypedAfterVoice(false);
    }
  };

  const handleFinish = async () => {
    if (finishingStage || !allAnswered) return;
    stopListening({ commitInterim: false, targetState: "idle" });
    handleStopTts();
    setFinishingStage(true);
    setActionError("");
    try {
      await onFinishStage?.();
    } catch (err) {
      setActionError(err.message || "Failed to finalize assessment.");
      setFinishingStage(false);
    }
  };

  // Timestamp-based 2-minute countdown per question (never resets on re-render or refresh)
  useEffect(() => {
    if (
      !currentQuestion ||
      isCurrentAnswered ||
      submittingAnswer ||
      finishingStage
    ) {
      return undefined;
    }

    let activeDeadline = deadlinesRef.current[currentIdx];
    if (!activeDeadline || !Number.isFinite(activeDeadline)) {
      activeDeadline = Date.now() + questionDurationSec * 1000;
      const nextDeadlines = [...deadlinesRef.current];
      nextDeadlines[currentIdx] = activeDeadline;
      deadlinesRef.current = nextDeadlines;
      setDeadlines(nextDeadlines);
      Promise.resolve(onStartQuestion?.(currentIdx)).then((res) => {
        if (res?.deadlineAt) {
          const serverMs = new Date(res.deadlineAt).getTime();
          if (Number.isFinite(serverMs) && serverMs > 0) {
            setDeadlines((prev) => {
              const updated = [...prev];
              updated[currentIdx] = serverMs;
              deadlinesRef.current = updated;
              return updated;
            });
          }
        }
      });
    }

    const tick = () => {
      const deadlineNow = deadlinesRef.current[currentIdx] || activeDeadline;
      const secsLeft = Math.max(
        0,
        Math.ceil((deadlineNow - Date.now()) / 1000)
      );
      setRemainingSeconds(secsLeft);

      if (secsLeft <= 0 && expiredIdxRef.current !== currentIdx) {
        expiredIdxRef.current = currentIdx;
        // Auto-submit whatever answer is present and move forward
        if (submittingLockRef.current) return;
        const pendingVoice = interimRef.current.trim();
        stopListening({ commitInterim: true, targetState: "idle" });
        handleStopTts();
        const combined = pendingVoice
          ? draftAnswerRef.current.trim()
            ? `${draftAnswerRef.current.trim()} ${pendingVoice}`
            : pendingVoice
          : draftAnswerRef.current.trim();

        const method =
          usedVoiceRef.current && typedAfterVoiceRef.current
            ? "mixed"
            : usedVoiceRef.current
            ? "voice"
            : "text";

        submittingLockRef.current = true;
        setSubmittingAnswer(true);
        Promise.resolve(
          onSubmitAnswer?.({
            questionIndex: currentQuestion.index ?? currentIdx,
            answer: combined,
            answerMethod: method,
            autoSubmitted: true,
          })
        )
          .then(() => {
            if (currentIdx < total - 1) {
              const nextIdx = currentIdx + 1;
              setCurrentIdx(nextIdx);
              setDraftAnswer(questions[nextIdx]?.answer || "");
              setUsedVoiceForCurrent(false);
              setTypedAfterVoice(false);
              setActionError("");
            } else {
              onFinishStage?.();
            }
          })
          .catch((err) => {
            setActionError(err?.message || "Auto-submit failed on timeout.");
          })
          .finally(() => {
            submittingLockRef.current = false;
            setSubmittingAnswer(false);
          });
      }
    };

    tick();
    const interval = setInterval(tick, 300);
    return () => clearInterval(interval);
  }, [
    currentIdx,
    currentQuestion,
    finishingStage,
    isCurrentAnswered,
    onFinishStage,
    onStartQuestion,
    onSubmitAnswer,
    questionDurationSec,
    questions,
    stopListening,
    submittingAnswer,
    total,
  ]);

  const handleConfirmEndInterview = () => {
    if (
      window.confirm(
        "Are you sure you want to end the interview? Progress saved so far will remain in your account."
      )
    ) {
      onExitTest?.();
    }
  };

  return (
    <div className="assessment-page">
      <div className="assessment-shell">
        <header className="assessment-topbar">
          <div className="assessment-topbar-left">
            <div className="assessment-brand">
              <Brain size={20} />
              <span>InterviewAI</span>
            </div>
            <button
              type="button"
              className="assessment-exit-btn"
              disabled={submittingAnswer || finishingStage}
              onClick={handleConfirmEndInterview}
            >
              <ArrowLeft size={15} />
              <span>End Interview</span>
            </button>
          </div>

          <StageProgressBar
            currentStage="voice_written"
            mcqLocked={assessment?.mcq?.locked}
            codingLocked={assessment?.coding?.locked}
            voiceLocked={assessment?.voiceWritten?.locked}
          />

          <div className="assessment-topbar-right">
            <span
              className={`assessment-meta-pill ${
                !isCurrentAnswered && remainingSeconds <= 20
                  ? "is-timer-warning"
                  : ""
              }`}
              role="timer"
              aria-live="off"
              title="2-minute timer for current question"
            >
              {isCurrentAnswered
                ? "Evaluated"
                : `${formatVwTimer(remainingSeconds)} left`}
            </span>
            <span className="assessment-meta-pill">
              Stage 3 • Written &amp; Voice
            </span>
          </div>
        </header>

        {assessment?.notice && (
          <div className="assessment-notice-banner" role="status">
            <FileText size={16} />
            <span>{assessment.notice}</span>
          </div>
        )}

        <main className="assessment-card vw-stage-card">
          <div className="stage-progress-header">
            <div className="stage-progress-meta">
              <span>
                Question {currentIdx + 1} of {total}
              </span>
              <span>
                {questions.filter((q) => q.answered).length}/{total} Evaluated •{" "}
                {Math.round(progressPct)}%
              </span>
            </div>
            <div className="stage-progress-track">
              <div
                className="stage-progress-fill"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {currentQuestion && (
            <>
              <div className="mcq-question-meta">
                <span className="stage-chip-topic">
                  {currentQuestion.category || "Technical"}
                </span>
                {currentQuestion.topic && (
                  <span className="stage-chip-diff">
                    {currentQuestion.topic}
                  </span>
                )}
                {currentQuestion.sourceType && (
                  <span className="stage-chip-topic">
                    {currentQuestion.sourceType === "resume"
                      ? "Resume-Based"
                      : "Topic-Based"}
                  </span>
                )}
                {isCurrentAnswered && (
                  <span className="stage-chip-done">
                    <CheckCircle2 size={12} />
                    Submitted &amp; Evaluated
                  </span>
                )}
              </div>

              <h2 className="vw-question-title">{currentQuestion.question}</h2>

              {/* B. AI Voice Question Controls (Play, Pause, Replay) */}
              <div className="vw-tts-bar">
                <div className="vw-tts-label">
                  <Volume2 size={16} />
                  <span>AI Voice Question</span>
                </div>

                <div className="vw-tts-buttons">
                  <button
                    type="button"
                    className={`vw-tts-btn ${
                      ttsState === "playing" ? "is-playing" : ""
                    }`}
                    disabled={!ttsSupported || ttsState === "playing"}
                    onClick={() => speakCurrentQuestion(false)}
                  >
                    <Play size={14} />
                    <span>{ttsState === "paused" ? "Resume" : "Play"}</span>
                  </button>

                  <button
                    type="button"
                    className="vw-tts-btn"
                    disabled={!ttsSupported || ttsState !== "playing"}
                    onClick={handlePauseTts}
                  >
                    <Pause size={14} />
                    <span>Pause</span>
                  </button>

                  <button
                    type="button"
                    className="vw-tts-btn"
                    disabled={!ttsSupported}
                    onClick={() => speakCurrentQuestion(true)}
                  >
                    <RotateCcw size={14} />
                    <span>Replay</span>
                  </button>

                  {ttsState !== "idle" && (
                    <button
                      type="button"
                      className="vw-tts-btn"
                      onClick={handleStopTts}
                    >
                      <VolumeX size={14} />
                      <span>Stop</span>
                    </button>
                  )}
                </div>
              </div>

              {ttsError && (
                <div className="assessment-error-banner" role="alert">
                  <AlertCircle size={15} />
                  <span>{ttsError}</span>
                </div>
              )}

              {/* C. Microphone Voice Answer + Permission & Status */}
              {!isCurrentAnswered && (
                <div className="vw-voice-panel">
                  <div className="vw-voice-head">
                    <div className="vw-mic-status">
                      <span
                        className={`vw-mic-dot state-${micState}`}
                        aria-hidden="true"
                      />
                      <strong>
                        {micState === "listening"
                          ? "Listening (Speech-to-Text Active)..."
                          : micState === "error"
                          ? "Microphone Issue"
                          : "Voice Input Ready"}
                      </strong>
                      <small>
                        Permission: {micPermission} • You may speak, type, or
                        edit your transcript below
                      </small>
                    </div>

                    <select
                      className="vw-lang-select"
                      value={voiceLang}
                      disabled={micState === "listening" || submittingAnswer}
                      onChange={(e) => setVoiceLang(e.target.value)}
                      aria-label="Speech recognition accent"
                    >
                      <option value="en-US">English (US)</option>
                      <option value="en-IN">English (India)</option>
                      <option value="en-GB">English (UK)</option>
                    </select>
                  </div>

                  <div className="vw-mic-controls">
                    <button
                      type="button"
                      className={`vw-mic-btn ${
                        micState === "listening" ? "recording" : ""
                      }`}
                      disabled={!sttSupported || submittingAnswer}
                      onClick={handleToggleMic}
                    >
                      {micState === "listening" ? (
                        <>
                          <Square size={15} />
                          <span>Stop Recording</span>
                        </>
                      ) : (
                        <>
                          <Mic size={16} />
                          <span>
                            {draftAnswer.trim()
                              ? "Continue Speaking Answer"
                              : "Start Voice Answer"}
                          </span>
                        </>
                      )}
                    </button>

                    {draftAnswer.trim() && (
                      <button
                        type="button"
                        className="stage-secondary-btn"
                        disabled={submittingAnswer || micState === "listening"}
                        onClick={() => {
                          setDraftAnswer("");
                          setUsedVoiceForCurrent(false);
                        }}
                      >
                        Clear Answer
                      </button>
                    )}
                  </div>

                  {interimTranscript && (
                    <div className="vw-live-transcript" aria-live="polite">
                      <span>Live Speech:</span> {interimTranscript}
                    </div>
                  )}

                  {voiceError && (
                    <div className="assessment-error-banner" role="alert">
                      <AlertCircle size={15} />
                      <span>{voiceError}</span>
                    </div>
                  )}
                </div>
              )}

              {/* D & E. Editable Written / Transcribed Answer Box */}
              <div className="vw-answer-box">
                <label htmlFor="stage3-answer-input">
                  {isCurrentAnswered
                    ? `Submitted Answer (${
                        currentQuestion.answerMethod || "text"
                      })`
                    : "Your Answer (Type directly or speak & edit transcript before submitting)"}
                </label>

                <textarea
                  id="stage3-answer-input"
                  rows={7}
                  value={isCurrentAnswered ? currentQuestion.answer : draftAnswer}
                  disabled={isCurrentAnswered || submittingAnswer}
                  onChange={(e) => {
                    if (actionError) setActionError("");
                    setDraftAnswer(e.target.value);
                    if (usedVoiceForCurrent) setTypedAfterVoice(true);
                  }}
                  placeholder="Type your detailed answer here, or use Start Voice Answer above to dictate and refine your response..."
                />
              </div>

              {actionError && (
                <div className="assessment-error-banner" role="alert">
                  <AlertCircle size={16} />
                  <span>{actionError}</span>
                </div>
              )}

              {/* F. Gemini AI Feedback after Answer Submission */}
              {isCurrentAnswered && (
                <section
                  className="vw-ai-feedback-card"
                  aria-label="Gemini AI Answer Feedback"
                >
                  <div className="vw-feedback-head">
                    <div className="vw-feedback-title">
                      <Sparkles size={18} />
                      <strong>Gemini AI Feedback</strong>
                    </div>
                    <span className="vw-feedback-score">
                      {currentQuestion.score}/100
                    </span>
                  </div>

                  <p className="vw-feedback-summary">
                    {currentQuestion.feedback}
                  </p>

                  <div className="vw-rubric-grid">
                    {currentQuestion.relevance && (
                      <div className="vw-rubric-box">
                        <small>Relevance</small>
                        <p>{currentQuestion.relevance}</p>
                      </div>
                    )}
                    {currentQuestion.clarity && (
                      <div className="vw-rubric-box">
                        <small>Clarity</small>
                        <p>{currentQuestion.clarity}</p>
                      </div>
                    )}
                    {currentQuestion.communication && (
                      <div className="vw-rubric-box">
                        <small>Communication</small>
                        <p>{currentQuestion.communication}</p>
                      </div>
                    )}
                    {currentQuestion.completeness && (
                      <div className="vw-rubric-box">
                        <small>Completeness</small>
                        <p>{currentQuestion.completeness}</p>
                      </div>
                    )}
                  </div>

                  <div className="vw-feedback-columns">
                    {currentQuestion.strengths?.length > 0 && (
                      <div className="vw-list-box pass">
                        <strong>Strengths</strong>
                        <ul>
                          {currentQuestion.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {currentQuestion.improvements?.length > 0 && (
                      <div className="vw-list-box warn">
                        <strong>Improvement Suggestions</strong>
                        <ul>
                          {currentQuestion.improvements.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {currentQuestion.improvedAnswer && (
                    <div className="vw-improved-answer">
                      <strong>
                        <Lightbulb size={14} /> Sample Improved Answer
                      </strong>
                      <p>{currentQuestion.improvedAnswer}</p>
                    </div>
                  )}
                </section>
              )}

              <div className="vw-actions-footer">
                {!isCurrentAnswered ? (
                  <button
                    type="button"
                    className="stage-primary-btn"
                    disabled={submittingAnswer}
                    onClick={handleSubmitSingleAnswer}
                  >
                    {submittingAnswer ? (
                      <Loader2 size={16} className="assessment-spin" />
                    ) : (
                      <Send size={16} />
                    )}
                    <span>
                      {submittingAnswer
                        ? "Evaluating with Gemini AI..."
                        : "Submit Answer"}
                    </span>
                  </button>
                ) : currentIdx < total - 1 ? (
                  <button
                    type="button"
                    className="stage-primary-btn"
                    disabled={finishingStage}
                    onClick={handleGoNextQuestion}
                  >
                    <span>Next Question</span>
                    <ArrowRight size={16} />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="stage-primary-btn"
                    disabled={finishingStage || !allAnswered}
                    onClick={handleFinish}
                  >
                    {finishingStage ? (
                      <Loader2 size={16} className="assessment-spin" />
                    ) : (
                      <CheckCircle2 size={16} />
                    )}
                    <span>
                      {finishingStage
                        ? "Generating Final Report..."
                        : "Complete Assessment & View Results"}
                    </span>
                  </button>
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
