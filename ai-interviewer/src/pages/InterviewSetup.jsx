import React, { useState } from "react";
import {
  Brain,
  Code2,
  BriefcaseBusiness,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";

import "./InterviewSetup.css";

export default function InterviewSetup({ onBack, onStart }) {
  const [role, setRole] = useState("Frontend Developer");
  const [type, setType] = useState("Technical");
  const [difficulty, setDifficulty] = useState("Medium");
  const [questions, setQuestions] = useState("10");

  const handleStart = () => {
    onStart({
      role,
      type,
      difficulty,
      questions,
    });
  };

  return (
    <div className="setup-page">
      <nav className="setup-navbar">
        <h2>
          <Brain size={28} />
          AI Interviewer
        </h2>

        <button className="setup-back-btn" onClick={onBack}>
          <ArrowLeft size={18} />
          Back to Dashboard
        </button>
      </nav>

      <main className="setup-container">
        <div className="setup-heading">
          <span className="setup-badge">INTERVIEW CONFIGURATION</span>

          <h1>
            Customize Your
            <br />
            <span>Interview Experience</span>
          </h1>

          <p>
            Select your preferences and get ready for your AI-powered
            mock interview.
          </p>
        </div>

        <div className="setup-card">
          <h2>
            <Code2 size={22} />
            Choose Your Job Role
          </h2>

          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option>Frontend Developer</option>
            <option>Backend Developer</option>
            <option>Java Developer</option>
            <option>Python Developer</option>
            <option>Data Scientist</option>
            <option>Full Stack Developer</option>
          </select>

          <h2>
            <BriefcaseBusiness size={22} />
            Interview Type
          </h2>

          <div className="setup-options">
            {["Technical", "HR"].map((item) => (
              <button
                key={item}
                className={`setup-option ${
                  type === item ? "selected" : ""
                }`}
                onClick={() => setType(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <h2>
            <Brain size={22} />
            Difficulty Level
          </h2>

          <div className="setup-options">
            {["Easy", "Medium", "Hard"].map((item) => (
              <button
                key={item}
                className={`setup-option ${
                  difficulty === item ? "selected" : ""
                }`}
                onClick={() => setDifficulty(item)}
              >
                {item}
              </button>
            ))}
          </div>

          <h2>Number of Questions</h2>

          <select
            value={questions}
            onChange={(e) => setQuestions(e.target.value)}
          >
            <option value="5">5 Questions</option>
            <option value="10">10 Questions</option>
            <option value="15">15 Questions</option>
            <option value="20">20 Questions</option>
          </select>

          <button className="setup-start-btn" onClick={handleStart}>
            Start Interview
            <ArrowRight size={20} />
          </button>
        </div>
      </main>
    </div>
  );
}