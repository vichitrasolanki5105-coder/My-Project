import { useState } from "react";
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
  Clock,
  ListChecks,
  Gauge,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";

import { setupInterviewApi } from "../utils/api";
import "./InterviewSetup.css";

const ROLE_OPTIONS = [
  { name: "Frontend Developer", icon: Code2, tag: "UI & React" },
  { name: "Backend Developer", icon: Server, tag: "APIs & DB" },
  { name: "Java Developer", icon: Coffee, tag: "JVM & OOP" },
  { name: "Python Developer", icon: Terminal, tag: "Automation" },
  { name: "Data Scientist", icon: BarChart3, tag: "ML & Stats" },
  { name: "Full Stack Developer", icon: Layers, tag: "End-to-End" },
];

const TYPE_OPTIONS = [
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
];

const DIFFICULTY_OPTIONS = [
  { value: "Easy", desc: "Foundational concepts", tone: "tone-easy" },
  { value: "Medium", desc: "Real-world scenarios", tone: "tone-medium" },
  { value: "Hard", desc: "Deep & challenging", tone: "tone-hard" },
];

const QUESTION_OPTIONS = [
  { value: "5", label: "5 Questions", mins: "~8 min" },
  { value: "10", label: "10 Questions", mins: "~15 min" },
  { value: "15", label: "15 Questions", mins: "~22 min" },
  { value: "20", label: "20 Questions", mins: "~30 min" },
];

export default function InterviewSetup({ onBack, onStart, onAuthExpired }) {
  const [role, setRole] = useState("Frontend Developer");
  const [type, setType] = useState("Technical");
  const [difficulty, setDifficulty] = useState("Medium");
  const [questions, setQuestions] = useState("10");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const selectedQuestionObj =
    QUESTION_OPTIONS.find((q) => q.value === questions) || QUESTION_OPTIONS[1];

  const handleStart = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await setupInterviewApi({
        role,
        type,
        difficulty,
        questions,
      });

      onStart({
        ...(data.config || { role, type, difficulty, questions }),
        questionList: data.questionList || [],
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
                      onClick={() => setType(item.value)}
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

            {/* Step 4: Number of Questions */}
            <div className="setup-block">
              <div className="setup-block-head">
                <h2>
                  <ListChecks size={19} />
                  <span>Number of Questions</span>
                </h2>
                <span className="setup-step-tag">Step 4</span>
              </div>

              <div className="question-cards-grid">
                {QUESTION_OPTIONS.map((item) => {
                  const isSelected = questions === item.value;
                  return (
                    <button
                      type="button"
                      key={item.value}
                      disabled={loading}
                      className={`question-card ${isSelected ? "selected" : ""}`}
                      onClick={() => setQuestions(item.value)}
                    >
                      <strong>{item.label}</strong>
                      <span>
                        <Clock size={12} />
                        {item.mins}
                      </span>
                    </button>
                  );
                })}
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
                <strong>{questions} Prompts</strong>
              </div>
              <div className="summary-row">
                <span>Estimated Time</span>
                <strong>{selectedQuestionObj.mins}</strong>
              </div>
            </div>

            <div className="summary-perks">
              <div className="summary-perk">
                <ShieldCheck size={16} />
                <span>Instant feedback &amp; score breakdown</span>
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
              disabled={loading}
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
