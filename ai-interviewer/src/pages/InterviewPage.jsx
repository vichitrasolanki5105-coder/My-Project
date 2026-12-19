import { useState, useEffect, useRef, useCallback, useMemo, memo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Trophy,
  Brain,
  Sparkles,
  RotateCcw,
  LayoutDashboard,
  Clock,
  Target,
  TrendingUp,
  AlertCircle,
  Lightbulb,
  Mic,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
  Keyboard,
  Trash2,
  Timer,
  AlertTriangle,
  Terminal,
  CheckCircle2,
  XCircle,
  Code2,
  FileText,
} from "lucide-react";

import { saveInterviewHistory } from "../utils/interviewHistory";
import {
  runCodingTestCasesApi,
  submitCodingSolutionApi,
} from "../utils/api";
import CodeEditor from "../components/CodeEditor";
import {
  getDefaultStarterCode,
  normalizeCodeFormatting,
} from "../utils/codeFormatting";
import {
  isSpeechSynthesisSupported,
  isSpeechRecognitionSupported,
  getSpeechRecognitionConstructor,
  ensureMicrophonePermission,
  mapMicrophoneError,
  speakText,
  stopSpeaking,
} from "../utils/speech";
import {
  DEFAULT_QUESTION_TIME_SECONDS,
  WARNING_THRESHOLD_SECONDS,
  formatCountdown,
  formatDurationLabel,
  getTimerPhase,
} from "../utils/timer";
import "./InterviewPage.css";

const fallbackTechnicalQuestions = [
  "Tell me about yourself and your technical background.",
  "What is the difference between Java and JavaScript?",
  "Explain the concept of Object-Oriented Programming.",
  "What is the difference between an array and a linked list?",
  "Explain the difference between stack and queue.",
  "What is a database and why do we use it?",
  "Explain the concept of inheritance in Java.",
  "What is the difference between HTML and CSS?",
  "What is the time complexity of binary search?",
  "How do you debug a programming problem?",
];

const fallbackHrQuestions = [
  "Tell me about yourself.",
  "What are your biggest strengths and weaknesses?",
  "Why should we hire you?",
  "Describe a challenging situation and how you handled it.",
  "How do you handle pressure and tight deadlines?",
  "Where do you see yourself in the next 3 years?",
  "Are you comfortable working in a team?",
  "What motivates you to perform well?",
  "Tell me about a mistake you made and what you learned from it.",
  "Do you have any questions for us?",
];

function evaluateAnswer(answer) {
  const text = answer.trim();
  if (!text) {
    return {
      score: 0,
      wordCount: 0,
      feedback: "No answer was provided for this question.",
      strengths: [],
      improvements: [
        "Write a clear explanation in your own words.",
        "Include an example to support your answer.",
      ],
    };
  }

  const words = text.split(/\s+/);
  const wordCount = words.length;

  let score = 30;
  if (wordCount >= 10) score += 15;
  if (wordCount >= 25) score += 20;
  if (wordCount >= 40) score += 15;

  const hasExample = /example|for example|such as|like/i.test(text);
  const hasExplanation =
    /because|therefore|which|where|when|this means|it helps/i.test(text);

  if (hasExample) score += 10;
  if (hasExplanation) score += 10;

  score = Math.min(score, 100);

  let feedback;
  const strengths = [];
  const improvements = [];

  if (wordCount < 10) {
    feedback =
      "Your answer is too short. Try explaining the concept in more detail.";
    improvements.push("Provide a more detailed explanation.");
    improvements.push("Include the main points of your answer.");
  } else if (wordCount < 25) {
    feedback =
      "Your answer is a good start, but it needs more explanation.";
    strengths.push("You attempted to answer the question.");
    improvements.push("Add more relevant details.");
  } else {
    feedback =
      "You provided a reasonable explanation. Keep practicing to make your answers clearer.";
    strengths.push("Your answer has a good amount of detail.");
  }

  if (hasExample) {
    strengths.push("You included an example.");
  } else {
    improvements.push("Try adding a practical example.");
  }

  if (hasExplanation) {
    strengths.push("You explained your reasoning.");
  } else {
    improvements.push("Explain why or how your answer works.");
  }

  if (wordCount >= 40) {
    strengths.push("Your answer is well-developed.");
  }

  if (improvements.length === 0) {
    improvements.push("Keep practicing to improve clarity and confidence.");
  }

  return {
    score,
    wordCount,
    feedback,
    strengths,
    improvements,
  };
}

function getQuestionText(item) {
  if (typeof item === "string") return item;
  return item?.question || "";
}

function getQuestionTopic(item) {
  if (item && typeof item === "object" && item.topic) return item.topic;
  return "";
}

const VoiceMicStatusBadge = memo(function VoiceMicStatusBadge({
  micState,
  isSpeaking,
  micPermissionState,
  sttSupported,
}) {
  const titleMap = {
    listening: "Listening continuously...",
    paused: "Recording paused",
    error: "Microphone unavailable",
    idle: isSpeaking
      ? "AI Interviewer is reading the question..."
      : "Microphone Ready",
  };

  const subtitleMap = {
    listening: "Speak naturally — click Pause or Stop when finished",
    paused: "Your transcript is saved — click Resume or edit below",
    error:
      micPermissionState === "denied"
        ? "Allow microphone permission in browser settings, then click Retry"
        : "Check your microphone or edit your answer directly below",
    idle:
      micPermissionState === "denied"
        ? "Microphone blocked in browser settings"
        : sttSupported
        ? "Click Start Microphone when you are ready to speak"
        : "Live Speech-to-Text unsupported in this browser — type below",
  };

  return (
    <div className="voice-status-row">
      <div
        className={`voice-mic-badge state-${micState}${
          isSpeaking && micState === "idle" ? " ai-reading" : ""
        }`}
        aria-hidden="true"
      >
        <Mic size={17} />
      </div>
      <div>
        <strong>{titleMap[micState] || titleMap.idle}</strong>
        <span>{subtitleMap[micState] || subtitleMap.idle}</span>
      </div>
    </div>
  );
});

function InterviewPage({ details, onBack, onDashboard, onAuthExpired }) {
  const role = details?.role || "Software Developer";
  const type = details?.type || "Technical";
  const difficulty = details?.difficulty || "Medium";

  const isCodingInterview =
    details?.type === "Coding" || details?.interviewMode === "coding";

  const selectedCount = Number(
    details?.questionCount || details?.questions || (isCodingInterview ? 3 : 5)
  );
  const parsedTimeLimit = Number(details?.questionTimeLimitSeconds);
  const questionTimeLimit =
    Number.isFinite(parsedTimeLimit) && parsedTimeLimit > 0
      ? Math.round(parsedTimeLimit)
      : isCodingInterview
      ? 300
      : DEFAULT_QUESTION_TIME_SECONDS;

  const backendList = useMemo(
    () =>
      Array.isArray(details?.questionList) && details.questionList.length > 0
        ? details.questionList
        : type.toLowerCase() === "hr"
        ? fallbackHrQuestions
        : fallbackTechnicalQuestions,
    [details?.questionList, type]
  );

  const totalQuestions = Math.min(
    Math.max(selectedCount, 1),
    backendList.length
  );

  const questions = useMemo(
    () => backendList.slice(0, totalQuestions),
    [backendList, totalQuestions]
  );

  const getFormattedStarter = (questionObj, lang) => {
    const raw =
      questionObj && typeof questionObj === "object"
        ? questionObj.starterCode?.[lang]
        : "";
    return normalizeCodeFormatting(raw || getDefaultStarterCode(lang), lang);
  };

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState(() => {
    if (isCodingInterview) {
      const lang = details?.codingLanguage || "javascript";
      return questions.map((q) => getFormattedStarter(q, lang));
    }
    return Array(totalQuestions).fill("");
  });
  const [codingLanguage, setCodingLanguage] = useState(
    details?.codingLanguage || "javascript"
  );
  const [codingLanguageByQuestion, setCodingLanguageByQuestion] = useState(() =>
    Array(totalQuestions).fill(details?.codingLanguage || "javascript")
  );
  const [codingSubmissions, setCodingSubmissions] = useState(() =>
    Array(totalQuestions).fill(null)
  );
  const [customStdin, setCustomStdin] = useState("");
  const [codingRunning, setCodingRunning] = useState(false);
  const [codingError, setCodingError] = useState("");

  const [timeRemainingByQuestion, setTimeRemainingByQuestion] = useState(() =>
    Array(totalQuestions).fill(questionTimeLimit)
  );
  const [timeTakenByQuestion, setTimeTakenByQuestion] = useState(() =>
    Array(totalQuestions).fill(0)
  );
  const [isPaused, setIsPaused] = useState(false);
  const [autoAdvanceNotice, setAutoAdvanceNotice] = useState("");
  const [interviewMode, setInterviewMode] = useState(
    isCodingInterview
      ? "coding"
      : details?.interviewMode === "voice"
      ? "voice"
      : "text"
  );
  const [autoSpeak, setAutoSpeak] = useState(
    details?.interviewMode === "voice"
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  // Mic state: "idle" | "listening" | "paused" | "error"
  const [micState, setMicState] = useState("idle");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [voiceLang, setVoiceLang] = useState("en-US");
  const [voiceError, setVoiceError] = useState("");
  const [micPermissionState, setMicPermissionState] = useState("prompt");

  const [finished, setFinished] = useState(false);
  const [savedInterview, setSavedInterview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [validationError, setValidationError] = useState("");

  const recognitionRef = useRef(null);
  const startSessionRef = useRef(null);
  const restartTimerRef = useRef(null);
  const isStartingMicRef = useRef(false);
  const micDesiredActiveRef = useRef(false);
  const micPermissionRef = useRef("prompt");
  const activeQuestionRef = useRef(0);
  const interimRef = useRef("");
  const questionsRef = useRef(questions);
  const voiceLangRef = useRef(voiceLang);
  const timeTakenRef = useRef(Array(totalQuestions).fill(0));
  const submittingRef = useRef(false);
  const expiredQuestionRef = useRef(-1);
  const autoAdvanceFnRef = useRef(null);

  useEffect(() => {
    activeQuestionRef.current = currentQuestion;
  }, [currentQuestion]);

  useEffect(() => {
    interimRef.current = interimTranscript;
  }, [interimTranscript]);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  useEffect(() => {
    voiceLangRef.current = voiceLang;
  }, [voiceLang]);

  const isListening = micState === "listening";
  const ttsSupported = isSpeechSynthesisSupported();
  const sttSupported = isSpeechRecognitionSupported();

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const detachRecognition = useCallback((rec) => {
    if (!rec) return;
    rec.onstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      rec.stop();
    } catch {
      // Ignore stop errors if already stopped
    }
  }, []);

  const commitPendingInterim = useCallback(() => {
    const pending = interimRef.current.trim();
    if (pending) {
      const targetIndex = activeQuestionRef.current;
      setAnswers((prev) => {
        const next = [...prev];
        const existing = String(next[targetIndex] || "").trim();
        next[targetIndex] = existing ? `${existing} ${pending}` : pending;
        return next;
      });
    }
    interimRef.current = "";
    setInterimTranscript("");
  }, []);

  const stopListening = useCallback(
    ({ commitInterim = true, targetState = "idle" } = {}) => {
      micDesiredActiveRef.current = false;
      isStartingMicRef.current = false;
      clearRestartTimer();

      if (recognitionRef.current) {
        const rec = recognitionRef.current;
        recognitionRef.current = null;
        detachRecognition(rec);
      }

      if (commitInterim) {
        commitPendingInterim();
      } else {
        interimRef.current = "";
        setInterimTranscript("");
      }

      setMicState(targetState);
    },
    [clearRestartTimer, commitPendingInterim, detachRecognition]
  );

  const handleStopSpeaking = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
  }, []);

  const handleSpeakQuestion = useCallback(
    (textToRead) => {
      const questionText = String(
        textToRead ??
          getQuestionText(questionsRef.current[activeQuestionRef.current])
      ).trim();
      if (!questionText) return;

      if (!ttsSupported) {
        setVoiceError(
          "Text-to-Speech is not supported in this browser. Read the question on screen."
        );
        return;
      }

      setVoiceError("");
      speakText(questionText, {
        lang: voiceLangRef.current,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: (msg) => {
          setIsSpeaking(false);
          setVoiceError(msg);
        },
      });
    },
    [ttsSupported]
  );

  useEffect(() => {
    return () => {
      stopListening({ commitInterim: false, targetState: "idle" });
      stopSpeaking();
    };
  }, [stopListening]);

  // Speak each new question aloud automatically ONLY when the question/mode changes
  useEffect(() => {
    if (finished || interviewMode !== "voice" || !autoSpeak || !ttsSupported) {
      return;
    }

    const questionText = getQuestionText(questionsRef.current[currentQuestion]);
    const timer = setTimeout(() => {
      handleSpeakQuestion(questionText);
    }, 150);

    return () => {
      clearTimeout(timer);
      stopSpeaking();
      setIsSpeaking(false);
    };
  }, [
    autoSpeak,
    currentQuestion,
    finished,
    handleSpeakQuestion,
    interviewMode,
    ttsSupported,
  ]);

  const startRecognitionSession = useCallback(() => {
    if (recognitionRef.current || !micDesiredActiveRef.current) {
      return;
    }

    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      micDesiredActiveRef.current = false;
      setMicState("error");
      setVoiceError(
        "Speech-to-Text API is unavailable in this browser. You can type your answer below."
      );
      return;
    }

    const recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = voiceLangRef.current;

    recognition.onstart = () => {
      isStartingMicRef.current = false;
      if (micDesiredActiveRef.current) {
        setMicState((prev) => (prev === "listening" ? prev : "listening"));
      }
    };

    recognition.onresult = (event) => {
      if (!micDesiredActiveRef.current) return;
      let finalizedSegment = "";
      let liveInterim = "";

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcriptChunk = String(
          event.results[i]?.[0]?.transcript || ""
        );
        if (event.results[i].isFinal) {
          finalizedSegment += `${transcriptChunk} `;
        } else {
          liveInterim += transcriptChunk;
        }
      }

      const cleanFinal = finalizedSegment.trim();
      if (cleanFinal) {
        const targetIdx = activeQuestionRef.current;
        setAnswers((prev) => {
          const next = [...prev];
          const existing = String(next[targetIdx] || "").trim();
          next[targetIdx] = existing ? `${existing} ${cleanFinal}` : cleanFinal;
          return next;
        });
      }

      const cleanInterim = liveInterim.trim();
      if (interimRef.current !== cleanInterim) {
        interimRef.current = cleanInterim;
        setInterimTranscript(cleanInterim);
      }
    };

    recognition.onerror = (event) => {
      const code = String(event?.error || "").toLowerCase();
      if (code === "aborted") {
        return;
      }

      // Brief silence ("no-speech") is non-fatal when user is continuously recording
      if (code === "no-speech" && micDesiredActiveRef.current) {
        return;
      }

      micDesiredActiveRef.current = false;
      isStartingMicRef.current = false;
      clearRestartTimer();

      if (code === "not-allowed" || code === "service-not-allowed") {
        micPermissionRef.current = "denied";
        setMicPermissionState("denied");
      }

      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
      detachRecognition(recognition);
      commitPendingInterim();
      setVoiceError(mapMicrophoneError(event));
      setMicState("error");
    };

    recognition.onend = () => {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
      isStartingMicRef.current = false;
      commitPendingInterim();

      // Seamless continuous recording: browsers often end a session after pauses;
      // keep micState="listening" steady and restart cleanly until user pauses/stops.
      if (micDesiredActiveRef.current) {
        clearRestartTimer();
        restartTimerRef.current = setTimeout(() => {
          restartTimerRef.current = null;
          if (micDesiredActiveRef.current && !recognitionRef.current) {
            startSessionRef.current?.();
          }
        }, 250);
        return;
      }

      setMicState((prev) =>
        prev === "paused" || prev === "error" ? prev : "idle"
      );
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (err) {
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null;
      }
      micDesiredActiveRef.current = false;
      isStartingMicRef.current = false;
      setMicState("error");
      setVoiceError(mapMicrophoneError(err));
    }
  }, [clearRestartTimer, commitPendingInterim, detachRecognition]);

  useEffect(() => {
    startSessionRef.current = startRecognitionSession;
  }, [startRecognitionSession]);

  const handleStartListening = async () => {
    if (saving || isListening || isStartingMicRef.current) return;
    isStartingMicRef.current = true;
    setVoiceError("");
    setValidationError("");

    if (!sttSupported) {
      isStartingMicRef.current = false;
      setMicState("error");
      setVoiceError(
        "Speech-to-Text is not supported in this browser. Please use Chrome or Edge for live voice recording, or type your answer below."
      );
      return;
    }

    // Stop AI speech before turning on microphone to avoid echo
    handleStopSpeaking();

    if (micPermissionRef.current !== "granted") {
      const permission = await ensureMicrophonePermission();
      if (!permission.granted) {
        isStartingMicRef.current = false;
        micPermissionRef.current = "denied";
        setMicPermissionState("denied");
        setMicState("error");
        setVoiceError(permission.error);
        return;
      }
      micPermissionRef.current = "granted";
      setMicPermissionState("granted");
    }

    micDesiredActiveRef.current = true;
    setMicState("listening");
    startRecognitionSession();
  };

  const handlePauseListening = () => {
    if (!isListening || saving) return;
    stopListening({ commitInterim: true, targetState: "paused" });
  };

  const handleStopListening = () => {
    if (saving) return;
    stopListening({ commitInterim: true, targetState: "idle" });
  };

  const handleModeSwitch = (nextMode) => {
    if (saving || nextMode === interviewMode) return;
    setVoiceError("");
    if (nextMode === "text") {
      stopListening({ commitInterim: true, targetState: "idle" });
      handleStopSpeaking();
    }
    setInterviewMode(nextMode);
    if (nextMode === "voice") {
      setAutoSpeak(true);
    }
  };

  const handleClearCurrentAnswer = () => {
    if (saving) return;
    stopListening({ commitInterim: false, targetState: "idle" });
    setVoiceError("");
    setValidationError("");
    setAnswers((prev) => {
      const next = [...prev];
      next[currentQuestion] = "";
      return next;
    });
  };

  const currentAnswer = answers[currentQuestion] || "";

  const localResults = answers.map((answer, index) => ({
    question: getQuestionText(questions[index]),
    answer,
    ...evaluateAnswer(answer),
  }));

  const totalScore = localResults.reduce((sum, result) => sum + result.score, 0);
  const localAverageScore = Math.round(totalScore / totalQuestions);

  const getPerformanceLabel = (scoreVal) => {
    if (scoreVal >= 80) return "Excellent";
    if (scoreVal >= 60) return "Good";
    if (scoreVal >= 40) return "Average";
    return "Keep Practicing";
  };

  const finalScore =
    savedInterview?.score !== undefined
      ? savedInterview.score
      : localAverageScore;
  const finalPerformance =
    savedInterview?.performance || getPerformanceLabel(finalScore);
  const displayResults =
    Array.isArray(savedInterview?.responses) &&
    savedInterview.responses.length > 0
      ? savedInterview.responses
      : localResults;
  const aiFeedback = savedInterview?.aiFeedback || null;
  const computedTotalDuration = timeTakenByQuestion.reduce(
    (sum, sec) => sum + (Number(sec) || 0),
    0
  );
  const finalTotalDuration =
    savedInterview?.totalDurationSeconds !== undefined
      ? savedInterview.totalDurationSeconds
      : computedTotalDuration;

  const currentTimeRemaining =
    timeRemainingByQuestion[currentQuestion] ?? questionTimeLimit;
  const currentTimeTaken = timeTakenByQuestion[currentQuestion] ?? 0;
  const timerPhase = getTimerPhase(currentTimeRemaining, { isPaused });

  const handleAnswerChange = (e) => {
    if (isPaused) return;
    if (validationError) setValidationError("");
    const updatedAnswers = [...answers];
    updatedAnswers[currentQuestion] = e.target.value;
    setAnswers(updatedAnswers);
  };

  const handleTogglePause = () => {
    if (finished || saving || submittingRef.current) return;
    setIsPaused((prev) => {
      const nextPaused = !prev;
      if (nextPaused) {
        if (isListening) {
          stopListening({ commitInterim: true, targetState: "paused" });
        }
        handleStopSpeaking();
      }
      return nextPaused;
    });
  };

  const handleAdvanceOrSubmit = useCallback(
    async ({ autoTriggered = false } = {}) => {
      if (finished || saving || submittingRef.current) return;
      if (!autoTriggered && isPaused) return;

      const pendingVoice = interimRef.current.trim();
      if (isListening || micState === "paused" || pendingVoice) {
        stopListening({ commitInterim: true, targetState: "idle" });
      } else if (micState === "error") {
        setMicState("idle");
        setVoiceError("");
      }
      handleStopSpeaking();

      const qIndex = activeQuestionRef.current;
      const effectiveAnswers = answers.map((ans, idx) => {
        if (idx !== qIndex || !pendingVoice) return ans;
        const existing = String(ans || "").trim();
        return existing ? `${existing} ${pendingVoice}` : pendingVoice;
      });
      const effectiveCurrentAnswer = effectiveAnswers[qIndex] || "";

      if (!autoTriggered && !effectiveCurrentAnswer.trim()) {
        setValidationError(
          interviewMode === "voice"
            ? "Please speak or type your answer before continuing."
            : "Please write your answer before continuing."
        );
        return;
      }

      setValidationError("");

      if (qIndex < totalQuestions - 1) {
        setAutoAdvanceNotice(
          autoTriggered
            ? `Time expired on Question ${qIndex + 1}. Moved to Question ${
                qIndex + 2
              }.`
            : ""
        );
        setCurrentQuestion(qIndex + 1);
        return;
      }

      // Lock synchronously to prevent duplicate submissions from rapid clicks or expiry ticks
      submittingRef.current = true;
      setAutoAdvanceNotice("");

      const capturedDurations = timeTakenRef.current;
      const finalLocalResults = isCodingInterview
        ? effectiveAnswers.map((code, index) => {
            const qObj = questionsRef.current[index] || {};
            const sub = codingSubmissions[index];
            const qLang = codingLanguageByQuestion[index] || codingLanguage;
            const passedTests = Number(sub?.passedCount) || 0;
            const totalTests =
              Number(sub?.totalCount) || Number(qObj.totalTestCasesCount) || 0;
            const testScore = Number.isFinite(Number(sub?.score))
              ? Number(sub.score)
              : 0;

            return {
              question: getQuestionText(qObj),
              questionTitle: qObj.title || `Coding Problem ${index + 1}`,
              topic: qObj.topic || "",
              difficulty: qObj.difficulty || difficulty,
              answer: code,
              submittedCode: code,
              language: qLang,
              executionStatus: sub?.executionStatus || "Not Submitted",
              compilationError: sub?.compilationError || "",
              passedTests,
              totalTests,
              testResults: Array.isArray(sub?.results) ? sub.results : [],
              timeTakenSeconds: Number(capturedDurations[index]) || 0,
              score: testScore,
              wordCount: String(code || "").trim().split(/\s+/).filter(Boolean).length,
              feedback:
                sub?.compilationError
                  ? "Submission failed to compile."
                  : totalTests > 0
                  ? `Passed ${passedTests}/${totalTests} test cases (${sub?.executionStatus || "Evaluated"}).`
                  : "Submitted for AI evaluation.",
              strengths: [],
              improvements: [],
            };
          })
        : effectiveAnswers.map((answer, index) => ({
            question: getQuestionText(questionsRef.current[index]),
            answer,
            timeTakenSeconds: Number(capturedDurations[index]) || 0,
            ...evaluateAnswer(answer),
          }));
      const finalLocalTotal = finalLocalResults.reduce(
        (sum, result) => sum + result.score,
        0
      );
      const finalLocalAvg = Math.round(finalLocalTotal / totalQuestions);
      const totalDurationSeconds = finalLocalResults.reduce(
        (sum, item) => sum + (item.timeTakenSeconds || 0),
        0
      );

      setSaving(true);
      setSaveError("");
      try {
        const saved = await saveInterviewHistory({
          role,
          type,
          difficulty,
          interviewMode: isCodingInterview ? "coding" : interviewMode,
          codingLanguage: isCodingInterview ? codingLanguage : "",
          resumeRef: details?.resumePersonalization?.resumeId || null,
          resumeFileName: details?.resumePersonalization?.resumeFileName || "",
          questionTimeLimitSeconds: questionTimeLimit,
          totalDurationSeconds,
          totalQuestions,
          score: finalLocalAvg,
          performance: getPerformanceLabel(finalLocalAvg),
          responses: finalLocalResults,
        });
        setSavedInterview(saved);
        setFinished(true);
      } catch (err) {
        submittingRef.current = false;
        if (err.status === 401 && onAuthExpired) {
          onAuthExpired();
          return;
        }
        setSaveError(
          err.message ||
            "Failed to save your interview results. Please try again."
        );
      } finally {
        setSaving(false);
      }
    },
    [
      answers,
      codingLanguage,
      codingLanguageByQuestion,
      codingSubmissions,
      details?.resumePersonalization?.resumeFileName,
      details?.resumePersonalization?.resumeId,
      difficulty,
      finished,
      handleStopSpeaking,
      interviewMode,
      isCodingInterview,
      isListening,
      isPaused,
      micState,
      onAuthExpired,
      questionTimeLimit,
      role,
      saving,
      stopListening,
      totalQuestions,
      type,
    ]
  );

  useEffect(() => {
    autoAdvanceFnRef.current = () => {
      handleAdvanceOrSubmit({ autoTriggered: true });
    };
  }, [handleAdvanceOrSubmit]);

  // Reset expired lock on question change
  useEffect(() => {
    expiredQuestionRef.current = -1;
  }, [currentQuestion]);

  // Per-question 1s countdown & elapsed tracker; pauses cleanly when isPaused/saving/finished
  useEffect(() => {
    if (finished || isPaused || saving) {
      return undefined;
    }

    const interval = setInterval(() => {
      if (submittingRef.current) return;
      const idx = activeQuestionRef.current;

      setTimeTakenByQuestion((prev) => {
        const next = [...prev];
        next[idx] = (Number(next[idx]) || 0) + 1;
        timeTakenRef.current = next;
        return next;
      });

      setTimeRemainingByQuestion((prev) => {
        const curr = prev[idx] ?? questionTimeLimit;
        if (curr <= 0) return prev;
        const nextVal = Math.max(0, curr - 1);
        const next = [...prev];
        next[idx] = nextVal;

        if (nextVal === 0 && expiredQuestionRef.current !== idx) {
          expiredQuestionRef.current = idx;
          setTimeout(() => {
            autoAdvanceFnRef.current?.();
          }, 0);
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [finished, isPaused, questionTimeLimit, saving]);

  const handleNext = () => handleAdvanceOrSubmit({ autoTriggered: false });

  const handlePrevious = () => {
    if (isPaused || saving || submittingRef.current) return;
    stopListening({ commitInterim: true, targetState: "idle" });
    handleStopSpeaking();
    setVoiceError("");
    setValidationError("");
    setAutoAdvanceNotice("");
    if (currentQuestion > 0) {
      setCurrentQuestion((prev) => prev - 1);
    }
  };

  const handleRestart = () => {
    stopListening({ commitInterim: false, targetState: "idle" });
    handleStopSpeaking();
    submittingRef.current = false;
    expiredQuestionRef.current = -1;
    const freshTaken = Array(totalQuestions).fill(0);
    timeTakenRef.current = freshTaken;
    if (isCodingInterview) {
      const defaultLang = details?.codingLanguage || "javascript";
      setCodingLanguage(defaultLang);
      setCodingLanguageByQuestion(Array(totalQuestions).fill(defaultLang));
      setCodingSubmissions(Array(totalQuestions).fill(null));
      setAnswers(questions.map((q) => getFormattedStarter(q, defaultLang)));
      setCodingError("");
      setCustomStdin("");
    } else {
      setAnswers(Array(totalQuestions).fill(""));
    }
    setTimeRemainingByQuestion(Array(totalQuestions).fill(questionTimeLimit));
    setTimeTakenByQuestion(freshTaken);
    setIsPaused(false);
    setAutoAdvanceNotice("");
    setCurrentQuestion(0);
    setSaveError("");
    setValidationError("");
    setVoiceError("");
    setSavedInterview(null);
    setFinished(false);
  };

  const currentQuestionObj = questions[currentQuestion];
  const activeCodingLang = isCodingInterview
    ? codingLanguageByQuestion[currentQuestion] || codingLanguage
    : "";
  const activeCodingSubmission = isCodingInterview
    ? codingSubmissions[currentQuestion]
    : null;

  const handleCodingLanguageSwitch = (nextLang) => {
    if (!isCodingInterview || isPaused || saving || codingRunning) return;
    setCodingLanguage(nextLang);
    setCodingLanguageByQuestion((prev) => {
      const next = [...prev];
      next[currentQuestion] = nextLang;
      return next;
    });
    const starter = getFormattedStarter(currentQuestionObj, nextLang);
    setAnswers((prev) => {
      const next = [...prev];
      next[currentQuestion] = starter;
      return next;
    });
    setCodingError("");
  };

  const handleCodeChange = (newCode) => {
    if (isPaused || saving) return;
    if (validationError) setValidationError("");
    if (codingError) setCodingError("");
    setAnswers((prev) => {
      const next = [...prev];
      next[currentQuestion] = newCode;
      return next;
    });
  };

  const handleResetCodingTemplate = () => {
    if (!isCodingInterview || isPaused || saving || codingRunning) return;
    const starter = getFormattedStarter(currentQuestionObj, activeCodingLang);
    handleCodeChange(starter);
    setCodingSubmissions((prev) => {
      const next = [...prev];
      next[currentQuestion] = null;
      return next;
    });
  };

  const handleRunCode = async ({ useCustomInput = false } = {}) => {
    if (!isCodingInterview || codingRunning || saving || isPaused) return;
    const code = answers[currentQuestion] || "";
    if (!code.trim()) {
      setCodingError("Please write some code before running.");
      return;
    }

    setCodingRunning(true);
    setCodingError("");
    try {
      const res = await runCodingTestCasesApi({
        questionId: currentQuestionObj?.id,
        language: activeCodingLang,
        code,
        customInput: useCustomInput ? customStdin : undefined,
      });
      setCodingSubmissions((prev) => {
        const next = [...prev];
        next[currentQuestion] = res;
        return next;
      });
    } catch (err) {
      if (err.status === 401 && onAuthExpired) {
        onAuthExpired();
        return;
      }
      setCodingError(err.message || "Code execution failed.");
    } finally {
      setCodingRunning(false);
    }
  };

  const handleSubmitCodingSolution = async () => {
    if (!isCodingInterview || codingRunning || saving || isPaused) return;
    const code = answers[currentQuestion] || "";
    if (!code.trim()) {
      setCodingError("Please write some code before submitting.");
      return;
    }

    setCodingRunning(true);
    setCodingError("");
    setValidationError("");
    try {
      const res = await submitCodingSolutionApi({
        questionId: currentQuestionObj?.id,
        language: activeCodingLang,
        code,
      });
      setCodingSubmissions((prev) => {
        const next = [...prev];
        next[currentQuestion] = res;
        return next;
      });
    } catch (err) {
      if (err.status === 401 && onAuthExpired) {
        onAuthExpired();
        return;
      }
      setCodingError(err.message || "Failed to evaluate solution.");
    } finally {
      setCodingRunning(false);
    }
  };

  const progress = ((currentQuestion + 1) / totalQuestions) * 100;
  const currentTopic = getQuestionTopic(questions[currentQuestion]);

  // Result Screen
  if (finished) {
    return (
      <div className="interview-page">
        <div className="result-container">
          <div className="result-header">
            <div className="result-trophy">
              <Trophy size={35} />
            </div>

            <span className="result-label">
              {aiFeedback
                ? "AI EVALUATION COMPLETE • SAVED TO ACCOUNT"
                : "INTERVIEW COMPLETED • SAVED TO ACCOUNT"}
            </span>

            <h1>
              Your Interview <span>Results</span>
            </h1>

            <p>Great job completing your practice interview!</p>
          </div>

          {savedInterview?.aiFeedbackAvailable === false &&
            savedInterview?.aiFeedbackError && (
              <div className="ai-notice-banner" role="status">
                <AlertCircle size={17} />
                <span>
                  Saved to MongoDB. AI evaluation unavailable:{" "}
                  {savedInterview.aiFeedbackError}
                </span>
              </div>
            )}

          <div className="result-score-card">
            <div className="score-circle">
              <span className="score-number">{finalScore}</span>
              <span className="score-total">/100</span>
            </div>

            <h2>{finalPerformance}</h2>

            <p>
              {aiFeedback
                ? "Gemini AI overall interview score"
                : "Your average practice score"}
            </p>
          </div>

          <div className="result-stats">
            <div className="result-stat">
              <CheckCircle size={23} />

              <div>
                <h3>{totalQuestions}</h3>
                <p>Questions Answered</p>
              </div>
            </div>

            <div className="result-stat">
              <Target size={23} />

              <div>
                <h3>{finalScore}%</h3>
                <p>Average Score</p>
              </div>
            </div>

            <div className="result-stat">
              <TrendingUp size={23} />

              <div>
                <h3>{finalPerformance}</h3>
                <p>Performance</p>
              </div>
            </div>

            <div className="result-stat">
              <Clock size={23} />

              <div>
                <h3>{formatDurationLabel(finalTotalDuration)}</h3>
                <p>Total Duration</p>
              </div>
            </div>
          </div>

          {aiFeedback && (
            <div className="ai-summary-card">
              <div className="ai-summary-head">
                <Sparkles size={20} />
                <h2>AI Performance Summary</h2>
              </div>

              {aiFeedback.summary && (
                <p className="ai-summary-text">{aiFeedback.summary}</p>
              )}

              <div className="ai-summary-columns">
                {aiFeedback.strengths?.length > 0 && (
                  <div className="feedback-list">
                    <h4>Key Strengths</h4>
                    {aiFeedback.strengths.map((item, idx) => (
                      <p key={idx}>
                        <CheckCircle size={15} />
                        {item}
                      </p>
                    ))}
                  </div>
                )}

                {aiFeedback.weaknesses?.length > 0 && (
                  <div className="feedback-list improvement-list">
                    <h4>Weaknesses</h4>
                    {aiFeedback.weaknesses.map((item, idx) => (
                      <p key={idx}>
                        <AlertCircle size={15} />
                        {item}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {aiFeedback.suggestions?.length > 0 && (
                <div className="feedback-list">
                  <h4>Improvement Suggestions</h4>
                  {aiFeedback.suggestions.map((item, idx) => (
                    <p key={idx}>
                      <Lightbulb size={15} />
                      {item}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="feedback-section">
            <div className="feedback-heading">
              <Sparkles size={23} />

              <div>
                <h2>Answer Feedback</h2>
                <p>Review your answers and improvement areas.</p>
              </div>
            </div>

            {displayResults.map((result, index) => (
              <div className="answer-result-card" key={index}>
                <div className="answer-result-top">
                  <span>
                    {result.questionTitle
                      ? `Problem ${index + 1}: ${result.questionTitle}`
                      : `Question ${index + 1}`}
                    {result.language && (
                      <span className="answer-time-tag">
                        <Code2 size={12} />
                        {result.language}
                      </span>
                    )}
                    {Number(result.totalTests) > 0 && (
                      <span className="answer-time-tag">
                        {result.passedTests || 0}/{result.totalTests} tests
                      </span>
                    )}
                    {Number(result.timeTakenSeconds) > 0 && (
                      <span className="answer-time-tag">
                        <Clock size={12} />
                        {formatDurationLabel(result.timeTakenSeconds)}
                      </span>
                    )}
                  </span>

                  <span className="answer-score">{result.score}/100</span>
                </div>

                <h3>{result.question}</h3>

                <div className="answer-progress">
                  <div
                    className="answer-progress-fill"
                    style={{
                      width: `${result.score}%`,
                    }}
                  ></div>
                </div>

                {(result.timeComplexity || result.spaceComplexity) && (
                  <div className="coding-complexity-row">
                    {result.timeComplexity && (
                      <span className="coding-complexity-pill">
                        Time: {result.timeComplexity}
                      </span>
                    )}
                    {result.spaceComplexity && (
                      <span className="coding-complexity-pill">
                        Space: {result.spaceComplexity}
                      </span>
                    )}
                    {result.executionStatus && (
                      <span className="coding-complexity-pill">
                        Status: {result.executionStatus}
                      </span>
                    )}
                  </div>
                )}

                <div className="your-answer">
                  <h4>
                    {result.submittedCode ? "Your Submitted Code" : "Your Answer"}
                  </h4>

                  {result.submittedCode ? (
                    <pre className="coding-result-code">
                      <code>{result.submittedCode}</code>
                    </pre>
                  ) : (
                    <p>{result.answer || "No answer provided."}</p>
                  )}
                </div>

                {result.compilationError && (
                  <div className="coding-compile-error-box">
                    <strong>Compilation Error</strong>
                    <pre>{result.compilationError}</pre>
                  </div>
                )}

                <div className="feedback-message">
                  <Brain size={18} />

                  <p>{result.feedback}</p>
                </div>

                {result.strengths?.length > 0 && (
                  <div className="feedback-list">
                    <h4>Strengths</h4>

                    {result.strengths.map((strength, strengthIndex) => (
                      <p key={strengthIndex}>
                        <CheckCircle size={15} />
                        {strength}
                      </p>
                    ))}
                  </div>
                )}

                {result.improvements?.length > 0 && (
                  <div className="feedback-list improvement-list">
                    <h4>Areas to Improve</h4>

                    {result.improvements.map(
                      (improvement, improvementIndex) => (
                        <p key={improvementIndex}>
                          <ArrowRight size={15} />
                          {improvement}
                        </p>
                      )
                    )}
                  </div>
                )}

                {result.improvedAnswer && (
                  <div className="your-answer improved-answer-box">
                    <h4>AI Improved Sample Answer</h4>
                    <p>{result.improvedAnswer}</p>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="result-actions">
            <button
              type="button"
              className="result-secondary-btn"
              onClick={handleRestart}
            >
              <RotateCcw size={18} />
              Try Again
            </button>

            <button
              type="button"
              className="result-secondary-btn"
              onClick={onBack}
            >
              <ArrowLeft size={18} />
              Back to Setup
            </button>

            {onDashboard && (
              <button
                type="button"
                className="result-primary-btn"
                onClick={onDashboard}
              >
                <LayoutDashboard size={18} />
                View Dashboard
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Interview Question Screen
  return (
    <div className="interview-page">
      <div className="interview-container">
        <div className="interview-topbar">
          <button
            type="button"
            className="back-button"
            disabled={saving}
            onClick={onBack}
          >
            <ArrowLeft size={18} />
            Back
          </button>

          <div className="interview-brand">
            <Brain size={22} />
            InterviewAI
          </div>

          <div className="interview-tag">
            {isCodingInterview
              ? `Coding • ${activeCodingLang.toUpperCase()}`
              : interviewMode === "voice"
              ? "Voice Mode"
              : "Text Mode"}{" "}
            • {details?.source === "resume" ? "Resume AI" : "Practice"}
          </div>
        </div>

        <div className="interview-info">
          <div>
            <span>Role</span>
            <h3>{role}</h3>
          </div>

          <div>
            <span>Interview Type</span>
            <h3>{type}</h3>
          </div>

          <div>
            <span>Difficulty &amp; Mode</span>
            <h3>
              {currentQuestionObj?.difficulty || difficulty} •{" "}
              {isCodingInterview
                ? `Coding (${activeCodingLang})`
                : interviewMode === "voice"
                ? "Voice"
                : "Text"}
            </h3>
          </div>
        </div>

        {isCodingInterview && details?.codingNotice && (
          <div className="coding-personalization-banner" role="status">
            <FileText size={16} />
            <span>{details.codingNotice}</span>
          </div>
        )}

        <div className="interview-mode-bar" role="group" aria-label="Answer mode">
            {isCodingInterview ? (
              <div className="coding-lang-bar">
                {[
                  { id: "javascript", label: "JavaScript" },
                  { id: "python", label: "Python" },
                  { id: "java", label: "Java" },
                  { id: "cpp", label: "C++" },
                ].map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    disabled={saving || isPaused || codingRunning}
                    className={`mode-pill-btn ${
                      activeCodingLang === lang.id ? "active" : ""
                    }`}
                    onClick={() => handleCodingLanguageSwitch(lang.id)}
                  >
                    <Code2 size={14} />
                    <span>{lang.label}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="mode-switch-pills">
                <button
                  type="button"
                  className={`mode-pill-btn ${interviewMode === "text" ? "active" : ""}`}
                  disabled={saving || isPaused}
                  onClick={() => handleModeSwitch("text")}
                >
                  <Keyboard size={15} />
                  <span>Text Mode</span>
                </button>

                <button
                  type="button"
                  className={`mode-pill-btn ${interviewMode === "voice" ? "active" : ""}`}
                  disabled={saving || isPaused}
                  onClick={() => handleModeSwitch("voice")}
                >
                  <Mic size={15} />
                  <span>Voice Mode</span>
                </button>
              </div>
            )}

            <div className="voice-tts-controls">
              <div
                className={`question-timer-pill phase-${timerPhase}`}
                role="timer"
                aria-live="off"
              >
                <Timer size={15} />
                <span>{formatCountdown(currentTimeRemaining)}</span>
                <small>
                  {isPaused
                    ? "Paused"
                    : timerPhase === "warning"
                    ? "Hurry"
                    : "Left"}
                </small>
              </div>

              <button
                type="button"
                className={`timer-pause-btn ${isPaused ? "paused" : ""}`}
                disabled={saving}
                onClick={handleTogglePause}
              >
                {isPaused ? <Play size={15} /> : <Pause size={15} />}
                <span>{isPaused ? "Resume Timer" : "Pause"}</span>
              </button>

              {!isCodingInterview && (
                <button
                  type="button"
                  className={`voice-speak-btn ${isSpeaking ? "speaking" : ""}`}
                  disabled={!ttsSupported || saving || isPaused}
                  onClick={() =>
                    isSpeaking ? handleStopSpeaking() : handleSpeakQuestion()
                  }
                >
                  {isSpeaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  <span>
                    {isSpeaking ? "Stop Voice" : "Read Question Aloud"}
                  </span>
                </button>
              )}

              {!isCodingInterview && interviewMode === "voice" && ttsSupported && (
                <button
                  type="button"
                  className={`voice-autospeak-btn ${autoSpeak ? "on" : ""}`}
                  disabled={saving || isPaused}
                  onClick={() => setAutoSpeak((prev) => !prev)}
                  aria-pressed={autoSpeak}
                >
                  <span>Auto-Read: {autoSpeak ? "On" : "Off"}</span>
                </button>
              )}
            </div>
          </div>

          {timerPhase === "warning" && !isPaused && (
            <div className="timer-warning-banner" role="status">
              <AlertTriangle size={16} />
              <span>
                Only <strong>{currentTimeRemaining}s</strong> remaining on this
                question (warning threshold: {WARNING_THRESHOLD_SECONDS}s). Your
                answer will auto-submit when the timer reaches 00:00.
              </span>
            </div>
          )}

          {isPaused && (
            <div className="timer-paused-banner" role="status">
              <Pause size={16} />
              <span>
                Interview paused at{" "}
                <strong>{formatCountdown(currentTimeRemaining)}</strong>{" "}
                remaining. Click <strong>Resume Timer</strong> to continue
                answering.
              </span>
            </div>
          )}

          {autoAdvanceNotice && (
            <div className="ai-notice-banner" role="status">
              <Clock size={16} />
              <span>{autoAdvanceNotice}</span>
            </div>
          )}

        <div className="question-progress-section">
          <div className="question-progress-text">
            <span>
              Question {currentQuestion + 1} of {totalQuestions}
            </span>

            <span>{Math.round(progress)}% completed</span>
          </div>

          <div className="question-progress-bar">
            <div
              className="question-progress-fill"
              style={{
                width: `${progress}%`,
              }}
            ></div>
          </div>
        </div>

        <div className="question-card">
          <div className="question-number">
            <Sparkles size={18} />
            {isCodingInterview
              ? `PROBLEM ${currentQuestion + 1}${
                  currentQuestionObj?.title ? `: ${currentQuestionObj.title}` : ""
                }`
              : `QUESTION ${currentQuestion + 1}`}
            {currentTopic && (
              <span className="question-topic-pill">{currentTopic}</span>
            )}
            {isCodingInterview && currentQuestionObj?.difficulty && (
              <span className="question-topic-pill">
                {currentQuestionObj.difficulty}
              </span>
            )}
            {isSpeaking && (
              <span className="ai-speaking-pill">
                <Volume2 size={13} />
                AI Interviewer Speaking...
              </span>
            )}
          </div>

          <h1>{getQuestionText(questions[currentQuestion])}</h1>

          <p className="question-description">
            {isCodingInterview
              ? "Read input from stdin and print exact expected output to stdout. Test with sample cases, then click Submit Code to evaluate against all test cases."
              : interviewMode === "voice"
              ? "Listen to the question, record your spoken answer with the microphone, then review or edit your transcript before continuing."
              : "Take your time and explain your answer clearly. Try to include examples where possible."}
          </p>

          {isCodingInterview && currentQuestionObj && (
            <div className="coding-workspace">
              {(currentQuestionObj.constraints?.length > 0 ||
                currentQuestionObj.examples?.length > 0) && (
                <div className="coding-problem-meta">
                  {currentQuestionObj.examples?.length > 0 && (
                    <div className="coding-examples-grid">
                      {currentQuestionObj.examples.map((ex, exIdx) => (
                        <div className="coding-example-card" key={exIdx}>
                          <span className="coding-example-label">
                            Example {exIdx + 1}
                          </span>
                          <div>
                            <small>Input:</small>
                            <pre>{ex.input}</pre>
                          </div>
                          <div>
                            <small>Expected Output:</small>
                            <pre>{ex.output}</pre>
                          </div>
                          {ex.explanation && (
                            <p className="coding-example-exp">{ex.explanation}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {currentQuestionObj.constraints?.length > 0 && (
                    <div className="coding-constraints-box">
                      <strong>Constraints</strong>
                      <ul>
                        {currentQuestionObj.constraints.map((c, cIdx) => (
                          <li key={cIdx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <CodeEditor
                value={currentAnswer}
                onChange={handleCodeChange}
                language={activeCodingLang}
                disabled={saving || isPaused}
                onReset={handleResetCodingTemplate}
              />

              <div className="coding-custom-stdin">
                <label htmlFor="custom-stdin-input">
                  Custom Stdin Input (Optional for quick Run)
                </label>
                <textarea
                  id="custom-stdin-input"
                  rows={2}
                  value={customStdin}
                  disabled={saving || isPaused || codingRunning}
                  onChange={(e) => setCustomStdin(e.target.value)}
                  placeholder="Leave blank to run against built-in sample test cases..."
                />
              </div>

              <div className="coding-actions-row">
                <button
                  type="button"
                  className="coding-run-btn"
                  disabled={codingRunning || saving || isPaused}
                  onClick={() => handleRunCode({ useCustomInput: false })}
                >
                  <Play size={15} />
                  <span>
                    {codingRunning ? "Executing..." : "Run Sample Tests"}
                  </span>
                </button>

                {customStdin.trim() && (
                  <button
                    type="button"
                    className="coding-run-btn"
                    disabled={codingRunning || saving || isPaused}
                    onClick={() => handleRunCode({ useCustomInput: true })}
                  >
                    <Terminal size={15} />
                    <span>Run Custom Input</span>
                  </button>
                )}

                <button
                  type="button"
                  className="coding-submit-btn"
                  disabled={codingRunning || saving || isPaused}
                  onClick={handleSubmitCodingSolution}
                >
                  <CheckCircle2 size={15} />
                  <span>
                    {codingRunning ? "Evaluating..." : "Submit Code"}
                  </span>
                </button>

                <span className="coding-elapsed-inline">
                  <Clock size={14} />
                  Elapsed: {formatDurationLabel(currentTimeTaken)} • Total:{" "}
                  {formatDurationLabel(computedTotalDuration)}
                </span>
              </div>

              {codingError && (
                <div className="interview-error-banner" role="alert">
                  <AlertCircle size={16} />
                  <span>{codingError}</span>
                </div>
              )}

              {activeCodingSubmission && (
                <div className="coding-results-panel">
                  <div className="coding-results-head">
                    <div className="coding-verdict-row">
                      {activeCodingSubmission.passed ? (
                        <CheckCircle2 size={18} className="verdict-pass" />
                      ) : (
                        <XCircle size={18} className="verdict-fail" />
                      )}
                      <strong>
                        {activeCodingSubmission.executionStatus} (
                        {activeCodingSubmission.passedCount}/
                        {activeCodingSubmission.totalCount} Passed)
                      </strong>
                    </div>
                    <span className="answer-score">
                      {activeCodingSubmission.score}/100
                    </span>
                  </div>

                  {activeCodingSubmission.compilationError && (
                    <div className="coding-compile-error-box">
                      <strong>Compilation Error</strong>
                      <pre>{activeCodingSubmission.compilationError}</pre>
                    </div>
                  )}

                  <div className="coding-testcase-list">
                    {(activeCodingSubmission.results || []).map((tc) => (
                      <div
                        key={tc.testCaseIndex}
                        className={`coding-tc-card ${
                          tc.passed ? "tc-pass" : "tc-fail"
                        }`}
                      >
                        <div className="coding-tc-head">
                          <span>
                            Test Case #{tc.testCaseIndex}
                            {tc.isHidden ? " (Hidden)" : ""}
                          </span>
                          <strong>{tc.statusDescription}</strong>
                        </div>
                        {!tc.isHidden && (
                          <div className="coding-tc-io">
                            <div>
                              <small>Input</small>
                              <pre>{tc.input}</pre>
                            </div>
                            <div>
                              <small>Expected</small>
                              <pre>{tc.expectedOutput}</pre>
                            </div>
                            <div>
                              <small>Actual</small>
                              <pre>{tc.actualOutput || "(empty)"}</pre>
                            </div>
                          </div>
                        )}
                        {tc.stderr && (
                          <pre className="coding-tc-stderr">{tc.stderr}</pre>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {interviewMode === "voice" && (
            <div className="voice-recorder-panel">
              <div className="voice-recorder-header">
                <VoiceMicStatusBadge
                  micState={micState}
                  isSpeaking={isSpeaking}
                  micPermissionState={micPermissionState}
                  sttSupported={sttSupported}
                />

                <label className="voice-lang-select-wrap">
                  <span>Accent</span>
                  <select
                    value={voiceLang}
                    disabled={isListening || saving}
                    onChange={(e) => setVoiceLang(e.target.value)}
                    aria-label="Speech recognition language"
                  >
                    <option value="en-US">English (US)</option>
                    <option value="en-IN">English (India)</option>
                    <option value="en-GB">English (UK)</option>
                  </select>
                </label>
              </div>

              <div className="voice-recorder-actions">
                {micState !== "listening" ? (
                  <button
                    type="button"
                    className="voice-mic-btn start"
                    disabled={saving || isPaused || !sttSupported}
                    onClick={handleStartListening}
                  >
                    {micState === "paused" ? <Play size={16} /> : <Mic size={17} />}
                    <span>
                      {micState === "paused"
                        ? "Resume Recording"
                        : micState === "error"
                        ? "Retry Microphone"
                        : currentAnswer.trim()
                        ? "Continue Recording"
                        : "Start Microphone"}
                    </span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="voice-mic-btn pause"
                      disabled={saving}
                      onClick={handlePauseListening}
                    >
                      <Pause size={16} />
                      <span>Pause</span>
                    </button>

                    <button
                      type="button"
                      className="voice-mic-btn stop"
                      disabled={saving}
                      onClick={handleStopListening}
                    >
                      <Square size={15} />
                      <span>Stop Recording</span>
                    </button>
                  </>
                )}

                {micState === "paused" && (
                  <button
                    type="button"
                    className="voice-mic-btn stop"
                    disabled={saving}
                    onClick={handleStopListening}
                  >
                    <Square size={15} />
                    <span>Finish Recording</span>
                  </button>
                )}

                {currentAnswer.trim() && (
                  <button
                    type="button"
                    className="voice-clear-btn"
                    disabled={saving}
                    onClick={handleClearCurrentAnswer}
                  >
                    <Trash2 size={15} />
                    <span>Clear Answer</span>
                  </button>
                )}
              </div>

              {(isListening || interimTranscript) && (
                <div className="live-transcript-box" aria-live="polite">
                  <span className="live-transcript-label">
                    Live Transcription
                  </span>
                  <p>
                    {interimTranscript ||
                      "Listening... start speaking and your words will appear here."}
                  </p>
                </div>
              )}

              {voiceError && (
                <div className="interview-error-banner" role="alert">
                  <AlertCircle size={16} />
                  <span>{voiceError}</span>
                </div>
              )}
            </div>
          )}

          {!isCodingInterview && (
            <div className="answer-input-area">
              <label htmlFor="answer">
                {interviewMode === "voice"
                  ? "Your Transcribed Answer (Review & Edit Before Submitting)"
                  : "Your Answer"}
              </label>

              <textarea
                id="answer"
                value={currentAnswer}
                onChange={handleAnswerChange}
                placeholder={
                  interviewMode === "voice"
                    ? "Your spoken answer will appear here in real time. You can also review or edit any words before submitting..."
                    : "Type your answer here..."
                }
                disabled={saving || isPaused}
                rows={8}
              />

              <div className="answer-footer">
                <span>
                  {currentAnswer.trim()
                    ? currentAnswer.trim().split(/\s+/).length
                    : 0}{" "}
                  words
                </span>

                <span>
                  <Clock size={15} />
                  Elapsed: {formatDurationLabel(currentTimeTaken)} • Total:{" "}
                  {formatDurationLabel(computedTotalDuration)}
                </span>
              </div>
            </div>
          )}

          {(validationError || saveError) && (
            <div className="interview-error-banner" role="alert">
              <AlertCircle size={16} />
              <span>{validationError || saveError}</span>
            </div>
          )}

          <div className="question-actions">
            <button
              type="button"
              className="previous-btn"
              onClick={handlePrevious}
              disabled={currentQuestion === 0 || saving || isPaused}
            >
              <ArrowLeft size={18} />
              Previous
            </button>

            <button
              type="button"
              className="next-btn"
              disabled={saving || isPaused}
              onClick={handleNext}
            >
              {saving
                ? "Evaluating & Saving..."
                : currentQuestion === totalQuestions - 1
                ? "Finish Interview"
                : "Next Question"}

              <ArrowRight size={18} />
            </button>
          </div>
        </div>

        <div className="interview-bottom-note">
          <Sparkles size={16} />

          <span>Practice makes progress. Keep improving!</span>
        </div>
      </div>
    </div>
  );
}

export default InterviewPage;
