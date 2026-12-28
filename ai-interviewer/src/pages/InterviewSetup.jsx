import { useState, useEffect, useRef } from "react";
import {
  Brain,
  Code2,
  Server,
  Coffee,
  Terminal,
  BarChart3,
  Layers,
  BriefcaseBusiness,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Check,
  CheckCircle2,
  Clock,
  ListChecks,
  Gauge,
  ShieldCheck,
  AlertCircle,
  FileText,
  Upload,
  Trash2,
  X,
  Mic,
  Keyboard,
  Braces,
} from "lucide-react";

import {
  setupInterviewApi,
  setupCodingInterviewApi,
  setupAssessmentApi,
  uploadResumeApi,
  deleteResumeApi,
  generateResumeQuestionsApi,
} from "../utils/api";
import {
  DEFAULT_QUESTION_TIME_SECONDS,
  MIN_QUESTION_TIME_SECONDS,
  MAX_QUESTION_TIME_SECONDS,
  clampQuestionTimeLimit,
  formatCountdown,
  formatDurationLabel,
} from "../utils/timer";
import "./InterviewSetup.css";

const ROLE_OPTIONS = [
  { name: "Frontend Developer", icon: Code2, tag: "UI & React" },
  { name: "Backend Developer", icon: Server, tag: "APIs & DB" },
  { name: "Full Stack Developer", icon: Layers, tag: "End-to-End" },
  { name: "Java Developer", icon: Coffee, tag: "JVM & OOP" },
  { name: "Python Developer", icon: Terminal, tag: "Automation" },
  { name: "Data Scientist", icon: BarChart3, tag: "ML & Stats" },
  { name: "Machine Learning Engineer", icon: Brain, tag: "PyTorch & NumPy" },
];

const TYPE_OPTIONS = [
  {
    value: "3-Stage Assessment",
    title: "3-Stage Assessment",
    desc: "Stage 1 MCQ -> Stage 2 Coding -> Stage 3 Voice & Written",
    icon: Sparkles,
  },
  {
    value: "Technical",
    title: "Technical",
    desc: "Core engineering, architecture & problem solving",
    icon: Code2,
  },
  {
    value: "HR",
    title: "HR",
    desc: "Behavioral, culture fit & communication skills",
    icon: BriefcaseBusiness,
  },
  {
    value: "Coding",
    title: "Coding",
    desc: "Live code editor, test cases & sandbox execution",
    icon: Braces,
  },
];

const CODING_LANGUAGE_OPTIONS = [
  { value: "javascript", title: "JavaScript", desc: "Node.js ES2023" },
  { value: "python", title: "Python", desc: "Python 3" },
  { value: "java", title: "Java", desc: "OpenJDK" },
  { value: "cpp", title: "C++", desc: "GCC C++17" },
];

const DIFFICULTY_OPTIONS = [
  { value: "Easy", desc: "Foundational concepts", tone: "tone-easy" },
  { value: "Medium", desc: "Real-world scenarios", tone: "tone-medium" },
  { value: "Hard", desc: "Deep & challenging", tone: "tone-hard" },
  { value: "Mixed", desc: "Balanced progression", tone: "tone-medium" },
];

const MOCK_MODE_OPTIONS = [
  {
    value: "resume",
    title: "Resume-Based",
    desc: "Questions generated directly from your uploaded resume skills, projects & experience.",
    icon: FileText,
  },
  {
    value: "topic",
    title: "Topic-Wise",
    desc: "Pick one or multiple subjects and difficulty level for focused mock practice.",
    icon: Layers,
  },
  {
    value: "combined",
    title: "Combined Mode",
    desc: "Blends your uploaded resume with selected topics, labeling every question source.",
    icon: Sparkles,
  },
];

const MOCK_TOPIC_OPTIONS = [
  "Java",
  "Python",
  "C++",
  "JavaScript",
  "DSA",
  "DBMS",
  "Operating System",
  "Computer Networks",
  "OOP",
  "HTML",
  "CSS",
  "React",
  "Node.js",
  "MongoDB",
  "Machine Learning",
  "Artificial Intelligence",
  "Software Engineering",
];

const QUESTION_PRESETS = ["5", "10", "15", "20"];
const CODING_QUESTION_PRESETS = ["2", "3", "4", "6"];
const TIME_LIMIT_PRESETS = [
  { seconds: 60, label: "1 min", desc: "Fast-paced" },
  { seconds: 90, label: "1.5 min", desc: "Balanced" },
  { seconds: 120, label: "2 min", desc: "Standard" },
  { seconds: 180, label: "3 min", desc: "Deep dive" },
];
const MAX_PDF_BYTES = 5 * 1024 * 1024;
const ANSWER_MODE_OPTIONS = [
  {
    value: "text",
    title: "Text Interview",
    desc: "Type detailed answers at your own pace",
    icon: Keyboard,
  },
  {
    value: "voice",
    title: "Voice Interview",
    desc: "AI speaks questions aloud & transcribes your mic answers live",
    icon: Mic,
  },
];

function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function InterviewSetup({ onBack, onStart, onAuthExpired }) {
  const [role, setRole] = useState("Frontend Developer");
  const [type, setType] = useState("3-Stage Assessment");
  const [mockMode, setMockMode] = useState("combined");
  const [selectedTopics, setSelectedTopics] = useState(["JavaScript", "React"]);
  const [difficulty, setDifficulty] = useState("Medium");
  const [questions, setQuestions] = useState("10");
  const [codingLanguage, setCodingLanguage] = useState("javascript");
  const [questionTimeLimitSeconds, setQuestionTimeLimitSeconds] = useState(300);

  const [answerMode, setAnswerMode] = useState("text");
  const [questionSource, setQuestionSource] = useState("standard");
  const [selectedFile, setSelectedFile] = useState(null);
  const [resume, setResume] = useState(null);
  const [resumeBusy, setResumeBusy] = useState(false);
  const [resumeError, setResumeError] = useState("");
  const [resumeSuccess, setResumeSuccess] = useState("");
  const resumeInputRef = useRef(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const resetFileInput = () => {
    if (resumeInputRef.current) {
      resumeInputRef.current.value = "";
    }
  };

  // Always start with a fresh file input and never auto-reuse a previous MongoDB resume
  useEffect(() => {
    resetFileInput();
  }, []);

  const handleQuestionSourceChange = (source) => {
    setQuestionSource(source);
    setError("");
    if (source === "resume") {
      setSelectedFile(null);
      setResumeError("");
      setResumeSuccess("");
      resetFileInput();
    }
  };

  const isAssessmentType = type === "3-Stage Assessment";
  const isCodingType = type === "Coding";
  const maxQuestionCount = isCodingType ? 8 : 20;
  const activePresets = isCodingType ? CODING_QUESTION_PRESETS : QUESTION_PRESETS;
  const numericQuestions = Math.min(
    Math.max(Number(questions) || (isCodingType ? 3 : 10), 1),
    maxQuestionCount
  );
  const clampedTimeLimit = clampQuestionTimeLimit(questionTimeLimitSeconds);
  const maxDurationSeconds = isAssessmentType
    ? 2 * clampedTimeLimit
    : numericQuestions * clampedTimeLimit;

  const handleTypeSelect = (nextType) => {
    setType(nextType);
    setError("");
    if (nextType === "Coding") {
      setQuestions((prev) => {
        const n = Number(prev);
        return n >= 1 && n <= 8 && prev !== "10" ? prev : "3";
      });
      setQuestionTimeLimitSeconds(300);
    } else if (nextType === "3-Stage Assessment") {
      setQuestionTimeLimitSeconds(300);
    } else if (type === "Coding" || type === "3-Stage Assessment") {
      setQuestions("10");
      setQuestionTimeLimitSeconds(DEFAULT_QUESTION_TIME_SECONDS);
    }
  };

  const handleQuestionCountInput = (val) => {
    const parsed = Number(val);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.min(Math.max(Math.round(parsed), 1), maxQuestionCount);
    setQuestions(String(clamped));
  };

  const handleTimeLimitInput = (val) => {
    const parsed = Number(val);
    if (Number.isNaN(parsed)) return;
    setQuestionTimeLimitSeconds(clampQuestionTimeLimit(parsed));
  };

  const handleResumeSelect = (e) => {
    const file = e.target.files?.[0];
    setResumeError("");
    setResumeSuccess("");
    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      resetFileInput();
      setSelectedFile(null);
      setResumeError("Only PDF files are allowed.");
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      resetFileInput();
      setSelectedFile(null);
      setResumeError("Resume file size must not exceed 5 MB.");
      return;
    }

    setSelectedFile(file);
  };

  const handleClearSelectedFile = () => {
    setSelectedFile(null);
    setResumeError("");
    resetFileInput();
  };

  const handleResumeUpload = async () => {
    if (!selectedFile) {
      setResumeError("Please select a PDF resume file first.");
      return;
    }

    setResumeError("");
    setResumeSuccess("");
    setResumeBusy(true);
    try {
      const data = await uploadResumeApi(selectedFile);
      const uploaded = data.resume || null;
      setResume(uploaded);
      setSelectedFile(null);
      resetFileInput();
      setQuestionSource("resume");
      setResumeSuccess(
        `Resume "${uploaded?.fileName || selectedFile.name}" uploaded successfully! Your personalized questions will use this PDF.`
      );
    } catch (err) {
      if (err.status === 401 && onAuthExpired) {
        onAuthExpired();
        return;
      }
      setResumeError(err.message || "Failed to upload PDF resume.");
    } finally {
      setResumeBusy(false);
    }
  };

  const handleResumeDelete = async () => {
    setResumeBusy(true);
    setResumeError("");
    setResumeSuccess("");
    try {
      await deleteResumeApi();
      setResume(null);
      setSelectedFile(null);
      resetFileInput();
      setQuestionSource("standard");
    } catch (err) {
      if (err.status === 401 && onAuthExpired) {
        onAuthExpired();
        return;
      }
      setResumeError(err.message || "Failed to delete resume.");
    } finally {
      setResumeBusy(false);
    }
  };

  const toggleTopic = (topicName) => {
    setSelectedTopics((prev) =>
      prev.includes(topicName)
        ? prev.filter((t) => t !== topicName)
        : [...prev, topicName]
    );
    setError("");
  };

  const handleStart = async () => {
    setLoading(true);
    setError("");
    try {
      if (type === "3-Stage Assessment") {
        if ((mockMode === "resume" || mockMode === "combined") && !resume) {
          setError(
            mockMode === "resume"
              ? "Please upload a PDF resume before starting a Resume-Based Mock Interview."
              : "Please upload a PDF resume for Combined Mode, or switch to Topic-Wise Mode."
          );
          setLoading(false);
          return;
        }
        if ((mockMode === "topic" || mockMode === "combined") && selectedTopics.length === 0) {
          setError("Please select at least one topic before starting.");
          setLoading(false);
          return;
        }

        const data = await setupAssessmentApi({
          role,
          mockMode,
          selectedTopics: mockMode === "resume" ? [] : selectedTopics,
          difficulty,
          codingLanguage,
          mcqCount: 20,
          codingCount: 2,
          voiceWrittenCount: 4,
          questionTimeLimitSeconds: 3600,
          useResume: mockMode !== "topic",
          resumeId: resume?.id || resume?._id,
        });

        onStart({
          type: "3-Stage Assessment",
          interviewMode: "assessment",
          mockMode,
          selectedTopics: mockMode === "resume" ? [] : selectedTopics,
          role,
          difficulty,
          codingLanguage,
          assessment: data.assessment,
        });
        return;
      }

      if (type === "Coding") {
        const data = await setupCodingInterviewApi({
          role,
          difficulty,
          language: codingLanguage,
          questions: numericQuestions,
          questionTimeLimitSeconds: clampedTimeLimit,
          useResume: true,
          resumeId: resume?.id || resume?._id,
          uploadId: resume?.uploadId,
        });

        onStart({
          ...(data.config || {
            role,
            type: "Coding",
            difficulty,
            interviewMode: "coding",
            codingLanguage,
            questionTimeLimitSeconds: clampedTimeLimit,
            questions: String(numericQuestions),
          }),
          type: "Coding",
          interviewMode: "coding",
          codingLanguage: data.config?.codingLanguage || codingLanguage,
          questionTimeLimitSeconds:
            data.config?.questionTimeLimitSeconds || clampedTimeLimit,
          questionList: data.questionList || [],
          resumePersonalization: data.resumePersonalization || null,
          codingNotice: data.notice || "",
          source: data.resumePersonalization?.resumeUsed ? "resume" : "standard",
        });
        return;
      }

      if (questionSource === "resume") {
        if (!resume) {
          setError(
            "Please select and upload a new PDF resume for this interview, or switch to Role Question Bank."
          );
          setLoading(false);
          return;
        }

        const data = await generateResumeQuestionsApi({
          role,
          type,
          difficulty,
          totalQuestions: numericQuestions,
          resumeId: resume.id,
          uploadId: resume.uploadId,
        });

        onStart({
          role,
          type,
          difficulty,
          interviewMode: answerMode,
          questionTimeLimitSeconds: clampedTimeLimit,
          questions: String(data.questions?.length || numericQuestions),
          questionList: data.questions || [],
          source: "resume",
        });
        return;
      }

      const data = await setupInterviewApi({
        role,
        type,
        difficulty,
        questions: String(numericQuestions),
        interviewMode: answerMode,
        questionTimeLimitSeconds: clampedTimeLimit,
      });

      onStart({
        ...(data.config || {
          role,
          type,
          difficulty,
          interviewMode: answerMode,
          questionTimeLimitSeconds: clampedTimeLimit,
          questions: String(numericQuestions),
        }),
        interviewMode: answerMode,
        questionTimeLimitSeconds:
          data.config?.questionTimeLimitSeconds || clampedTimeLimit,
        questionList: data.questionList || [],
        source: "standard",
      });
    } catch (err) {
      if (err.status === 401 && onAuthExpired) {
        onAuthExpired();
        return;
      }
      setError(err.message || "Unable to prepare interview questions.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="setup-page">
      <div className="setup-ambient-glow" aria-hidden="true" />

      <header className="setup-navbar">
        <div className="setup-brand">
          <div className="setup-brand-icon">
            <Brain size={20} />
          </div>
          <span>
            AI <span className="setup-brand-accent">Interviewer</span>
          </span>
        </div>

        <button
          type="button"
          className="setup-back-btn"
          disabled={loading}
          onClick={onBack}
        >
          <ArrowLeft size={17} />
          <span>Back to Dashboard</span>
        </button>
      </header>

      <main className="setup-container">
        <div className="setup-heading">
          <span className="setup-badge">
            <Sparkles size={13} />
            <span>INTERVIEW CONFIGURATION</span>
          </span>

          <h1>
            Customize Your{" "}
            <span className="setup-gradient-text">Interview Experience</span>
          </h1>

          <p>
            Pick your target role, interview format, and difficulty to launch
            an adaptive AI mock session tailored to your goals.
          </p>
        </div>

        <div className="setup-layout">
          {/* Left Configuration Card */}
          <section className="setup-card" aria-label="Interview preferences">
            {/* Step 1: Role */}
            <div className="setup-block">
              <div className="setup-block-head">
                <h2>
                  <Code2 size={19} />
                  <span>Choose Your Job Role</span>
                </h2>
                <span className="setup-step-tag">Step 1</span>
              </div>

              <div className="role-cards-grid">
                {ROLE_OPTIONS.map((item) => {
                  const Icon = item.icon;
                  const isSelected = role === item.name;
                  return (
                    <button
                      type="button"
                      key={item.name}
                      disabled={loading}
                      className={`role-card ${isSelected ? "selected" : ""}`}
                      onClick={() => setRole(item.name)}
                    >
                      <div className="role-card-icon">
                        <Icon size={18} />
                      </div>
                      <div className="role-card-text">
                        <strong>{item.name}</strong>
                        <span>{item.tag}</span>
                      </div>
                      {isSelected && (
                        <span className="role-card-check" aria-hidden="true">
                          <Check size={13} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Type */}
            <div className="setup-block">
              <div className="setup-block-head">
                <h2>
                  <BriefcaseBusiness size={19} />
                  <span>Interview Type</span>
                </h2>
                <span className="setup-step-tag">Step 2</span>
              </div>

              <div className="type-cards-grid">
                {TYPE_OPTIONS.map((item) => {
                  const Icon = item.icon;
                  const isSelected = type === item.value;
                  return (
                    <button
                      type="button"
                      key={item.value}
                      disabled={loading}
                      className={`type-card ${isSelected ? "selected" : ""}`}
                      onClick={() => handleTypeSelect(item.value)}
                    >
                      <div className="type-card-top">
                        <div className="type-card-icon">
                          <Icon size={18} />
                        </div>
                        {isSelected && (
                          <span className="type-card-check" aria-hidden="true">
                            <Check size={13} />
                          </span>
                        )}
                      </div>
                      <strong>{item.title}</strong>
                      <span>{item.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {(isCodingType || isAssessmentType) && (
              <div className="setup-block">
                <div className="setup-block-head">
                  <h2>
                    <Terminal size={19} />
                    <span>
                      {isAssessmentType
                        ? "Stage 2 Coding Language"
                        : "Programming Language"}
                    </span>
                  </h2>
                  <span className="setup-step-tag">Coding</span>
                </div>

                <div className="question-cards-grid">
                  {CODING_LANGUAGE_OPTIONS.map((lang) => {
                    const isSelected = codingLanguage === lang.value;
                    return (
                      <button
                        type="button"
                        key={lang.value}
                        disabled={loading}
                        className={`question-card ${
                          isSelected ? "selected" : ""
                        }`}
                        onClick={() => setCodingLanguage(lang.value)}
                      >
                        <strong>{lang.title}</strong>
                        <span>{lang.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Mock Interview Mode Selector (Resume-Based, Topic-Wise, Combined Mode) */}
            {isAssessmentType && (
              <div className="setup-block">
                <div className="setup-block-head">
                  <h2>
                    <Sparkles size={19} />
                    <span>Choose Mock Interview Mode</span>
                  </h2>
                  <span className="setup-step-tag">Mode</span>
                </div>

                <div className="type-cards-grid three-cols">
                  {MOCK_MODE_OPTIONS.map((modeItem) => {
                    const Icon = modeItem.icon;
                    const isSelected = mockMode === modeItem.value;
                    return (
                      <button
                        type="button"
                        key={modeItem.value}
                        disabled={loading}
                        className={`type-card ${isSelected ? "selected" : ""}`}
                        onClick={() => {
                          setMockMode(modeItem.value);
                          setError("");
                        }}
                      >
                        <div className="type-card-top">
                          <div className="type-card-icon">
                            <Icon size={18} />
                          </div>
                          {isSelected && (
                            <span className="type-card-check" aria-hidden="true">
                              <Check size={13} />
                            </span>
                          )}
                        </div>
                        <strong>{modeItem.title}</strong>
                        <span>{modeItem.desc}</span>
                      </button>
                    );
                  })}
                </div>

                {(mockMode === "topic" || mockMode === "combined") && (
                  <div className="setup-topics-wrap">
                    <div className="setup-topics-head">
                      <strong>
                        Select Topics ({selectedTopics.length} selected)
                      </strong>
                      {selectedTopics.length > 0 && (
                        <span>{selectedTopics.join(", ")}</span>
                      )}
                    </div>
                    <div className="setup-topics-chips">
                      {MOCK_TOPIC_OPTIONS.map((tName) => {
                        const active = selectedTopics.includes(tName);
                        return (
                          <button
                            key={tName}
                            type="button"
                            disabled={loading}
                            className={`setup-topic-chip ${
                              active ? "selected" : ""
                            }`}
                            onClick={() => toggleTopic(tName)}
                          >
                            {active && <Check size={12} />}
                            <span>{tName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Difficulty */}
            <div className="setup-block">
              <div className="setup-block-head">
                <h2>
                  <Gauge size={19} />
                  <span>Difficulty Level</span>
                </h2>
                <span className="setup-step-tag">Step 3</span>
              </div>

              <div className="difficulty-cards-grid">
                {DIFFICULTY_OPTIONS.map((item) => {
                  const isSelected = difficulty === item.value;
                  return (
                    <button
                      type="button"
                      key={item.value}
                      disabled={loading}
                      className={`difficulty-card ${item.tone} ${
                        isSelected ? "selected" : ""
                      }`}
                      onClick={() => setDifficulty(item.value)}
                    >
                      <div className="difficulty-top">
                        <span className="difficulty-dot" aria-hidden="true" />
                        <strong>{item.value}</strong>
                      </div>
                      <span>{item.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 4: Number of Questions (1-20) or Assessment Timer */}
            <div className="setup-block">
              <div className="setup-block-head">
                <h2>
                  <ListChecks size={19} />
                  <span>
                    {isAssessmentType
                      ? "Assessment Structure & Coding Timer"
                      : "Number of Questions (1–20)"}
                  </span>
                </h2>
                <span className="setup-step-tag">Step 4</span>
              </div>

              {isAssessmentType ? (
                <div className="question-cards-grid">
                  <div className="question-card selected">
                    <strong>Stage 1: 20 MCQs</strong>
                    <span>1 minute per question</span>
                  </div>
                  <div className="question-card selected">
                    <strong>Stage 2: 2 Coding</strong>
                    <span>60 min shared ({codingLanguage.toUpperCase()})</span>
                  </div>
                  <div className="question-card selected">
                    <strong>Stage 3: 4 Prompts</strong>
                    <span>2 min per question (Voice + Text)</span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="question-cards-grid">
                    {activePresets.map((preset) => {
                      const isSelected = String(numericQuestions) === preset;
                      const mins = `~${Math.max(
                        2,
                        Math.round((Number(preset) * clampedTimeLimit) / 60)
                      )} min`;
                      return (
                        <button
                          type="button"
                          key={preset}
                          disabled={loading}
                          className={`question-card ${isSelected ? "selected" : ""}`}
                          onClick={() => setQuestions(preset)}
                        >
                          <strong>
                            {preset} {isCodingType ? "Problems" : "Questions"}
                          </strong>
                          <span>
                            <Clock size={12} />
                            {mins}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="question-custom-row">
                    <label htmlFor="custom-question-count">
                      Custom count (1–{maxQuestionCount}):
                    </label>
                    <input
                      id="custom-question-count"
                      type="range"
                      min="1"
                      max={maxQuestionCount}
                      disabled={loading}
                      value={numericQuestions}
                      onChange={(e) => handleQuestionCountInput(e.target.value)}
                    />
                    <input
                      type="number"
                      min="1"
                      max={maxQuestionCount}
                      aria-label="Custom number of questions"
                      disabled={loading}
                      value={numericQuestions}
                      onChange={(e) => handleQuestionCountInput(e.target.value)}
                      className="question-number-input"
                    />
                  </div>
                </>
              )}

              <div className="time-limit-section">
                <div className="time-limit-head">
                  <span>
                    <Clock size={14} />
                    Time Limit Per Question
                  </span>
                  <strong>{formatCountdown(clampedTimeLimit)} / question</strong>
                </div>

                <div className="question-cards-grid">
                  {TIME_LIMIT_PRESETS.map((preset) => {
                    const isSelected = clampedTimeLimit === preset.seconds;
                    return (
                      <button
                        type="button"
                        key={preset.seconds}
                        disabled={loading}
                        className={`question-card ${
                          isSelected ? "selected" : ""
                        }`}
                        onClick={() =>
                          setQuestionTimeLimitSeconds(preset.seconds)
                        }
                      >
                        <strong>{preset.label}</strong>
                        <span>{preset.desc}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="question-custom-row">
                  <label htmlFor="custom-time-limit">
                    Custom seconds ({MIN_QUESTION_TIME_SECONDS}–
                    {MAX_QUESTION_TIME_SECONDS}s):
                  </label>
                  <input
                    id="custom-time-limit"
                    type="range"
                    min={MIN_QUESTION_TIME_SECONDS}
                    max={MAX_QUESTION_TIME_SECONDS}
                    step="15"
                    disabled={loading}
                    value={clampedTimeLimit}
                    onChange={(e) => handleTimeLimitInput(e.target.value)}
                  />
                  <input
                    type="number"
                    min={MIN_QUESTION_TIME_SECONDS}
                    max={MAX_QUESTION_TIME_SECONDS}
                    aria-label="Custom time limit in seconds"
                    disabled={loading}
                    value={clampedTimeLimit}
                    onChange={(e) => handleTimeLimitInput(e.target.value)}
                    className="question-number-input"
                  />
                </div>
              </div>
            </div>

            {/* Step 5: Answer Mode (Text vs Voice) for standalone Text/HR interviews */}
            {!isCodingType && !isAssessmentType && (
              <div className="setup-block">
                <div className="setup-block-head">
                  <h2>
                    <Mic size={19} />
                    <span>Interview Mode</span>
                  </h2>
                  <span className="setup-step-tag">Step 5</span>
                </div>

                <div className="type-cards-grid">
                  {ANSWER_MODE_OPTIONS.map((item) => {
                    const Icon = item.icon;
                    const isSelected = answerMode === item.value;
                    return (
                      <button
                        type="button"
                        key={item.value}
                        disabled={loading}
                        className={`type-card ${isSelected ? "selected" : ""}`}
                        onClick={() => setAnswerMode(item.value)}
                      >
                        <div className="type-card-top">
                          <div className="type-card-icon">
                            <Icon size={18} />
                          </div>
                          {isSelected && (
                            <span className="type-card-check" aria-hidden="true">
                              <Check size={13} />
                            </span>
                          )}
                        </div>
                        <strong>{item.title}</strong>
                        <span>{item.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Step 6: Optional Resume Upload & Personalized Questions */}
            <div className="setup-block">
              <div className="setup-block-head">
                <h2>
                  <FileText size={19} />
                  <span>Question Mode &amp; PDF Resume</span>
                </h2>
                <span className="setup-step-tag">Optional</span>
              </div>

              <div className="type-cards-grid">
                <button
                  type="button"
                  disabled={loading}
                  className={`type-card ${
                    questionSource === "standard" ? "selected" : ""
                  }`}
                  onClick={() => handleQuestionSourceChange("standard")}
                >
                  <div className="type-card-top">
                    <div className="type-card-icon">
                      <Code2 size={18} />
                    </div>
                    {questionSource === "standard" && (
                      <span className="type-card-check" aria-hidden="true">
                        <Check size={13} />
                      </span>
                    )}
                  </div>
                  <strong>Role Question Bank</strong>
                  <span>Curated technical &amp; HR prompts for {role}</span>
                </button>

                <button
                  type="button"
                  disabled={loading}
                  className={`type-card ${
                    questionSource === "resume" ? "selected" : ""
                  }`}
                  onClick={() => handleQuestionSourceChange("resume")}
                >
                  <div className="type-card-top">
                    <div className="type-card-icon">
                      <Sparkles size={18} />
                    </div>
                    {questionSource === "resume" && (
                      <span className="type-card-check" aria-hidden="true">
                        <Check size={13} />
                      </span>
                    )}
                  </div>
                  <strong>Resume Personalized AI</strong>
                  <span>
                    Upload a fresh PDF resume to tailor questions for this interview
                  </span>
                </button>
              </div>

              <div className="setup-resume-box">
                <div className="setup-resume-empty">
                  <div>
                    <strong>Upload New PDF Resume (Max 5 MB)</strong>
                    <span>
                      Select a fresh PDF for this session to extract skills,
                      education, projects &amp; experience.
                    </span>
                  </div>

                  <label className="setup-upload-btn">
                    <Upload size={14} />
                    <span>{selectedFile ? "Change PDF" : "Select PDF"}</span>
                    <input
                      ref={resumeInputRef}
                      type="file"
                      accept=".pdf,application/pdf"
                      disabled={resumeBusy || loading}
                      onChange={handleResumeSelect}
                      hidden
                    />
                  </label>
                </div>

                {selectedFile && (
                  <div className="setup-selected-file">
                    <div className="setup-resume-meta">
                      <FileText size={18} />
                      <div>
                        <strong>{selectedFile.name}</strong>
                        <span>
                          Selected PDF ({formatFileSize(selectedFile.size)}) •
                          Ready to upload
                        </span>
                      </div>
                    </div>

                    <div className="setup-resume-actions">
                      <button
                        type="button"
                        className="setup-upload-confirm-btn"
                        disabled={resumeBusy || loading}
                        onClick={handleResumeUpload}
                      >
                        <Upload size={14} />
                        <span>{resumeBusy ? "Uploading..." : "Upload PDF"}</span>
                      </button>

                      <button
                        type="button"
                        className="setup-delete-resume-btn"
                        disabled={resumeBusy || loading}
                        onClick={handleClearSelectedFile}
                        aria-label="Clear selected PDF"
                      >
                        <X size={14} />
                        <span>Clear</span>
                      </button>
                    </div>
                  </div>
                )}

                {resumeSuccess && (
                  <div className="setup-success-banner" role="status">
                    <CheckCircle2 size={15} />
                    <span>{resumeSuccess}</span>
                  </div>
                )}

                {resume && (
                  <div className="setup-resume-info">
                    <div className="setup-resume-meta">
                      <FileText size={18} />
                      <div>
                        <strong>Active for this interview: {resume.fileName}</strong>
                        <span>
                          {resume.skills?.length || 0} skills •{" "}
                          {resume.projects?.length || 0} projects •{" "}
                          {resume.experience?.length || 0} experience lines
                        </span>
                      </div>
                    </div>

                    <div className="setup-resume-actions">
                      <button
                        type="button"
                        className="setup-delete-resume-btn"
                        disabled={resumeBusy || loading}
                        onClick={handleResumeDelete}
                      >
                        <Trash2 size={14} />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                )}

                {resume?.skills?.length > 0 && (
                  <div className="setup-skills-tags">
                    {resume.skills.slice(0, 8).map((skill) => (
                      <span key={skill} className="setup-skill-pill">
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                {resumeError && (
                  <div className="setup-error-banner" role="alert">
                    <AlertCircle size={15} />
                    <span>{resumeError}</span>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Right Live Session Preview Card */}
          <aside className="setup-summary-card" aria-label="Session summary">
            <div className="summary-card-orb" aria-hidden="true" />

            <div className="summary-header">
              <span className="summary-status">
                <span className="summary-pulse-dot" aria-hidden="true" />
                Ready to Launch
              </span>
              <h3>Session Blueprint</h3>
              <p>Live overview of your upcoming AI mock interview.</p>
            </div>

            <div className="summary-details">
              <div className="summary-row">
                <span>Target Role</span>
                <strong>{role}</strong>
              </div>
              <div className="summary-row">
                <span>Interview Type</span>
                <strong>{type}</strong>
              </div>
              <div className="summary-row">
                <span>Difficulty</span>
                <strong>{difficulty}</strong>
              </div>
              <div className="summary-row">
                <span>Questions</span>
                <strong>
                  {isAssessmentType
                    ? "20 MCQ (1m ea) + 2 Coding (60m) + 4 Voice/Text (2m ea)"
                    : `${numericQuestions} Prompts`}
                </strong>
              </div>
              <div className="summary-row">
                <span>Answer Mode</span>
                <strong>
                  {isAssessmentType
                    ? `MCQ + ${
                        CODING_LANGUAGE_OPTIONS.find(
                          (l) => l.value === codingLanguage
                        )?.title || codingLanguage
                      } + Voice/Written`
                    : isCodingType
                    ? `Coding (${
                        CODING_LANGUAGE_OPTIONS.find(
                          (l) => l.value === codingLanguage
                        )?.title || codingLanguage
                      })`
                    : answerMode === "voice"
                    ? "Voice (Mic + AI Speech)"
                    : "Text"}
                </strong>
              </div>
              <div className="summary-row">
                <span>Question Source</span>
                <strong>
                  {isAssessmentType
                    ? mockMode === "resume"
                      ? resume
                        ? `Resume-Based (${resume.fileName})`
                        : "Resume-Based (Upload Required)"
                      : mockMode === "topic"
                      ? `Topic-Wise (${selectedTopics.length} selected)`
                      : `Combined (${selectedTopics.length} topics + Resume)`
                    : isCodingType
                    ? "Role + Latest Resume AI"
                    : questionSource === "resume"
                    ? "AI From Resume"
                    : "Role Question Bank"}
                </strong>
              </div>
              {isAssessmentType && (mockMode === "topic" || mockMode === "combined") && selectedTopics.length > 0 && (
                <div className="summary-row">
                  <span>Selected Topics</span>
                  <strong>{selectedTopics.slice(0, 4).join(", ")}{selectedTopics.length > 4 ? ` +${selectedTopics.length - 4}` : ""}</strong>
                </div>
              )}
              <div className="summary-row">
                <span>Time Per Question</span>
                <strong>{formatDurationLabel(clampedTimeLimit)}</strong>
              </div>
              <div className="summary-row">
                <span>{isAssessmentType ? "Coding Stage Timer" : "Max Duration"}</span>
                <strong>{formatDurationLabel(maxDurationSeconds)}</strong>
              </div>
            </div>

            <div className="summary-perks">
              <div className="summary-perk">
                <ShieldCheck size={16} />
                <span>AI evaluation, strengths &amp; improved answers</span>
              </div>
              <div className="summary-perk">
                <Sparkles size={16} />
                <span>Saved automatically to your MongoDB history</span>
              </div>
            </div>

            {error && (
              <div className="setup-error-banner" role="alert">
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              className="setup-start-btn"
              disabled={loading || resumeBusy}
              onClick={handleStart}
            >
              <span>{loading ? "Preparing Questions..." : "Start Interview"}</span>
              <ArrowRight size={19} />
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
}
