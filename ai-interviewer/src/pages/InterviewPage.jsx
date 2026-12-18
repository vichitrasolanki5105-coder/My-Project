import { useState, useEffect, useRef, useCallback } from "react";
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
  MicOff,
  Volume2,
  VolumeX,
  Keyboard,
  Trash2,
} from "lucide-react";

import { saveInterviewHistory } from "../utils/interviewHistory";
import {
  isSpeechSynthesisSupported,
  isSpeechRecognitionSupported,
  getSpeechRecognitionConstructor,
  ensureMicrophonePermission,
  mapMicrophoneError,
  speakText,
  stopSpeaking,
} from "../utils/speech";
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

function InterviewPage({ details, onBack, onDashboard, onAuthExpired }) {
  const role = details?.role || "Software Developer";
  const type = details?.type || "Technical";
  const difficulty = details?.difficulty || "Medium";

  const selectedCount = Number(
    details?.questionCount || details?.questions || 5
  );

  const backendList =
    Array.isArray(details?.questionList) && details.questionList.length > 0
      ? details.questionList
      : type.toLowerCase() === "hr"
      ? fallbackHrQuestions
      : fallbackTechnicalQuestions;

  const totalQuestions = Math.min(
    Math.max(selectedCount, 1),
    backendList.length
  );

  const questions = backendList.slice(0, totalQuestions);

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState(Array(totalQuestions).fill(""));
  const [interviewMode, setInterviewMode] = useState(
    details?.interviewMode === "voice" ? "voice" : "text"
  );
  const [autoSpeak, setAutoSpeak] = useState(
    details?.interviewMode === "voice"
  );
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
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
  const activeQuestionRef = useRef(0);
  const interimRef = useRef("");

  useEffect(() => {
    activeQuestionRef.current = currentQuestion;
  }, [currentQuestion]);

  useEffect(() => {
    interimRef.current = interimTranscript;
  }, [interimTranscript]);

  const ttsSupported = isSpeechSynthesisSupported();
  const sttSupported = isSpeechRecognitionSupported();

  const stopListening = useCallback(({ commitInterim = true } = {}) => {
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.stop();
      } catch {
        // Ignore stop errors if already stopped
      }
    }

    const pending = interimRef.current.trim();
    if (commitInterim && pending) {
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
    setIsListening(false);
  }, []);

  const handleStopSpeaking = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
  }, []);

  const handleSpeakQuestion = useCallback(
    (textToRead) => {
      const questionText = String(
        textToRead ?? getQuestionText(questions[activeQuestionRef.current])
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
        lang: voiceLang,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: (msg) => {
          setIsSpeaking(false);
          setVoiceError(msg);
        },
      });
    },
    [questions, ttsSupported, voiceLang]
  );

  useEffect(() => {
    return () => {
      stopListening({ commitInterim: false });
      stopSpeaking();
    };
  }, [stopListening]);

  // Speak each new question aloud automatically when in Voice Mode + Auto-Read
  const activeQuestionPrompt = getQuestionText(questions[currentQuestion]);
  useEffect(() => {
    if (finished || interviewMode !== "voice" || !autoSpeak || !ttsSupported) {
      return;
    }

    const timer = setTimeout(() => {
      handleSpeakQuestion(activeQuestionPrompt);
    }, 150);

    return () => {
      clearTimeout(timer);
      stopSpeaking();
      setIsSpeaking(false);
    };
  }, [
    activeQuestionPrompt,
    autoSpeak,
    currentQuestion,
    finished,
    handleSpeakQuestion,
    interviewMode,
    ttsSupported,
  ]);

  const handleStartListening = async () => {
    if (saving || isListening) return;
    setVoiceError("");
    setValidationError("");

    if (!sttSupported) {
      setVoiceError(
        "Speech-to-Text is not supported in this browser. Please use Chrome or Edge for live voice recording, or type your answer below."
      );
      return;
    }

    // Stop AI speech before turning on microphone to avoid echo
    handleStopSpeaking();

    const permission = await ensureMicrophonePermission();
    if (!permission.granted) {
      setMicPermissionState("denied");
      setVoiceError(permission.error);
      return;
    }
    setMicPermissionState("granted");

    const SpeechRecognitionCtor = getSpeechRecognitionConstructor();
    if (!SpeechRecognitionCtor) {
      setVoiceError(
        "Speech-to-Text API is unavailable in this browser. You can type your answer below."
      );
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = voiceLang;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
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
        interimRef.current = cleanInterim;
        setInterimTranscript(cleanInterim);
      };

      recognition.onerror = (event) => {
        if (event?.error === "aborted") {
          return;
        }
        if (
          event?.error === "not-allowed" ||
          event?.error === "service-not-allowed"
        ) {
          setMicPermissionState("denied");
        }
        setVoiceError(mapMicrophoneError(event));
        recognitionRef.current = null;
        setIsListening(false);
        interimRef.current = "";
        setInterimTranscript("");
      };

      recognition.onend = () => {
        const pending = interimRef.current.trim();
        if (pending) {
          const targetIdx = activeQuestionRef.current;
          setAnswers((prev) => {
            const next = [...prev];
            const existing = String(next[targetIdx] || "").trim();
            next[targetIdx] = existing ? `${existing} ${pending}` : pending;
            return next;
          });
        }
        interimRef.current = "";
        setInterimTranscript("");
        recognitionRef.current = null;
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      recognitionRef.current = null;
      setIsListening(false);
      setVoiceError(mapMicrophoneError(err));
    }
  };

  const handleModeSwitch = (nextMode) => {
    if (saving || nextMode === interviewMode) return;
    setVoiceError("");
    if (nextMode === "text") {
      stopListening({ commitInterim: true });
      handleStopSpeaking();
    }
    setInterviewMode(nextMode);
    if (nextMode === "voice") {
      setAutoSpeak(true);
    }
  };

  const handleClearCurrentAnswer = () => {
    if (saving) return;
    stopListening({ commitInterim: false });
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

  const handleAnswerChange = (e) => {
    if (validationError) setValidationError("");
    const updatedAnswers = [...answers];
    updatedAnswers[currentQuestion] = e.target.value;
    setAnswers(updatedAnswers);
  };

  const handleNext = async () => {
    const pendingVoice = interimRef.current.trim();
    if (isListening || pendingVoice) {
      stopListening({ commitInterim: true });
    }
    handleStopSpeaking();

    const effectiveAnswers = answers.map((ans, idx) => {
      if (idx !== currentQuestion || !pendingVoice) return ans;
      const existing = String(ans || "").trim();
      return existing ? `${existing} ${pendingVoice}` : pendingVoice;
    });
    const effectiveCurrentAnswer = effectiveAnswers[currentQuestion] || "";

    if (!effectiveCurrentAnswer.trim()) {
      setValidationError(
        interviewMode === "voice"
          ? "Please speak or type your answer before continuing."
          : "Please write your answer before continuing."
      );
      return;
    }

    setValidationError("");

    if (currentQuestion < totalQuestions - 1) {
      setCurrentQuestion((prev) => prev + 1);
      return;
    }

    const finalLocalResults = effectiveAnswers.map((answer, index) => ({
      question: getQuestionText(questions[index]),
      answer,
      ...evaluateAnswer(answer),
    }));
    const finalLocalTotal = finalLocalResults.reduce(
      (sum, result) => sum + result.score,
      0
    );
    const finalLocalAvg = Math.round(finalLocalTotal / totalQuestions);

    setSaving(true);
    setSaveError("");
    try {
      const saved = await saveInterviewHistory({
        role,
        type,
        difficulty,
        interviewMode,
        totalQuestions,
        score: finalLocalAvg,
        performance: getPerformanceLabel(finalLocalAvg),
        responses: finalLocalResults,
      });
      setSavedInterview(saved);
      setFinished(true);
    } catch (err) {
      if (err.status === 401 && onAuthExpired) {
        onAuthExpired();
        return;
      }
      setSaveError(
        err.message || "Failed to save your interview results. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePrevious = () => {
    stopListening({ commitInterim: true });
    handleStopSpeaking();
    setValidationError("");
    if (currentQuestion > 0) {
      setCurrentQuestion((prev) => prev - 1);
    }
  };

  const handleRestart = () => {
    stopListening({ commitInterim: false });
    handleStopSpeaking();
    setAnswers(Array(totalQuestions).fill(""));
    setCurrentQuestion(0);
    setSaveError("");
    setValidationError("");
    setVoiceError("");
    setSavedInterview(null);
    setFinished(false);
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
                  <span>Question {index + 1}</span>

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

                <div className="your-answer">
                  <h4>Your Answer</h4>

                  <p>{result.answer || "No answer provided."}</p>
                </div>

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
            {interviewMode === "voice" ? "Voice Mode" : "Text Mode"} •{" "}
            {details?.source === "resume" ? "Resume AI" : "Practice"}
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
              {difficulty} • {interviewMode === "voice" ? "Voice" : "Text"}
            </h3>
          </div>
        </div>

        <div className="interview-mode-bar" role="group" aria-label="Answer mode">
          <div className="mode-switch-pills">
            <button
              type="button"
              className={`mode-pill-btn ${interviewMode === "text" ? "active" : ""}`}
              disabled={saving}
              onClick={() => handleModeSwitch("text")}
            >
              <Keyboard size={15} />
              <span>Text Mode</span>
            </button>

            <button
              type="button"
              className={`mode-pill-btn ${interviewMode === "voice" ? "active" : ""}`}
              disabled={saving}
              onClick={() => handleModeSwitch("voice")}
            >
              <Mic size={15} />
              <span>Voice Mode</span>
            </button>
          </div>

          <div className="voice-tts-controls">
            <button
              type="button"
              className={`voice-speak-btn ${isSpeaking ? "speaking" : ""}`}
              disabled={!ttsSupported || saving}
              onClick={() =>
                isSpeaking ? handleStopSpeaking() : handleSpeakQuestion()
              }
            >
              {isSpeaking ? <VolumeX size={15} /> : <Volume2 size={15} />}
              <span>
                {isSpeaking ? "Stop Voice" : "Read Question Aloud"}
              </span>
            </button>

            {interviewMode === "voice" && ttsSupported && (
              <button
                type="button"
                className={`voice-autospeak-btn ${autoSpeak ? "on" : ""}`}
                disabled={saving}
                onClick={() => setAutoSpeak((prev) => !prev)}
                aria-pressed={autoSpeak}
              >
                <span>Auto-Read: {autoSpeak ? "On" : "Off"}</span>
              </button>
            )}
          </div>
        </div>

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
            QUESTION {currentQuestion + 1}
            {currentTopic && (
              <span className="question-topic-pill">{currentTopic}</span>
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
            {interviewMode === "voice"
              ? "Listen to the question, record your spoken answer with the microphone, then review or edit your transcript before continuing."
              : "Take your time and explain your answer clearly. Try to include examples where possible."}
          </p>

          {interviewMode === "voice" && (
            <div className="voice-recorder-panel">
              <div className="voice-recorder-header">
                <div className="voice-status-row">
                  <span
                    className={`voice-status-dot ${
                      isListening ? "listening" : isSpeaking ? "speaking" : ""
                    }`}
                    aria-hidden="true"
                  />
                  <div>
                    <strong>
                      {isListening
                        ? "Listening to your answer..."
                        : isSpeaking
                        ? "AI Interviewer is reading the question..."
                        : "Microphone Ready"}
                    </strong>
                    <span>
                      {micPermissionState === "denied"
                        ? "Microphone blocked in browser settings"
                        : sttSupported
                        ? "Click Start Microphone and speak clearly"
                        : "Live Speech-to-Text unsupported in this browser — type below"}
                    </span>
                  </div>
                </div>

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
                {!isListening ? (
                  <button
                    type="button"
                    className="voice-mic-btn start"
                    disabled={saving || !sttSupported}
                    onClick={handleStartListening}
                  >
                    <Mic size={17} />
                    <span>
                      {currentAnswer.trim()
                        ? "Continue Recording"
                        : "Start Microphone"}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="voice-mic-btn stop"
                    disabled={saving}
                    onClick={() => stopListening({ commitInterim: true })}
                  >
                    <MicOff size={17} />
                    <span>Stop Recording</span>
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
              disabled={saving}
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
                {interviewMode === "voice"
                  ? isListening
                    ? "Recording active"
                    : "Review transcript before submitting"
                  : "Take your time"}
              </span>
            </div>
          </div>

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
              disabled={currentQuestion === 0 || saving}
            >
              <ArrowLeft size={18} />
              Previous
            </button>

            <button
              type="button"
              className="next-btn"
              disabled={saving}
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
