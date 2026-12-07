import { useState } from "react";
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
} from "lucide-react";

import { saveInterviewHistory } from "../utils/interviewHistory";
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
  const [finished, setFinished] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [validationError, setValidationError] = useState("");

  const currentAnswer = answers[currentQuestion] || "";

  const results = answers.map((answer, index) => ({
    question: questions[index],
    answer,
    ...evaluateAnswer(answer),
  }));

  const totalScore = results.reduce((sum, result) => sum + result.score, 0);
  const averageScore = Math.round(totalScore / totalQuestions);

  const getPerformance = () => {
    if (averageScore >= 80) return "Excellent";
    if (averageScore >= 60) return "Good";
    if (averageScore >= 40) return "Average";
    return "Keep Practicing";
  };

  const handleAnswerChange = (e) => {
    if (validationError) setValidationError("");
    const updatedAnswers = [...answers];
    updatedAnswers[currentQuestion] = e.target.value;
    setAnswers(updatedAnswers);
  };

  const handleNext = async () => {
    if (!currentAnswer.trim()) {
      setValidationError("Please write your answer before continuing.");
      return;
    }

    setValidationError("");

    if (currentQuestion < totalQuestions - 1) {
      setCurrentQuestion((prev) => prev + 1);
      return;
    }

    setSaving(true);
    setSaveError("");
    try {
      await saveInterviewHistory({
        role,
        type,
        difficulty,
        totalQuestions,
        score: averageScore,
        performance: getPerformance(),
        responses: results,
      });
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
    setValidationError("");
    if (currentQuestion > 0) {
      setCurrentQuestion((prev) => prev - 1);
    }
  };

  const handleRestart = () => {
    setAnswers(Array(totalQuestions).fill(""));
    setCurrentQuestion(0);
    setSaveError("");
    setValidationError("");
    setFinished(false);
  };

  const progress = ((currentQuestion + 1) / totalQuestions) * 100;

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
              INTERVIEW COMPLETED • SAVED TO ACCOUNT
            </span>

            <h1>
              Your Interview <span>Results</span>
            </h1>

            <p>Great job completing your practice interview!</p>
          </div>

          <div className="result-score-card">
            <div className="score-circle">
              <span className="score-number">{averageScore}</span>
              <span className="score-total">/100</span>
            </div>

            <h2>{getPerformance()}</h2>

            <p>Your average practice score</p>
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
                <h3>{averageScore}%</h3>
                <p>Average Score</p>
              </div>
            </div>

            <div className="result-stat">
              <TrendingUp size={23} />

              <div>
                <h3>{getPerformance()}</h3>
                <p>Performance</p>
              </div>
            </div>
          </div>

          <div className="feedback-section">
            <div className="feedback-heading">
              <Sparkles size={23} />

              <div>
                <h2>Answer Feedback</h2>
                <p>Review your answers and improvement areas.</p>
              </div>
            </div>

            {results.map((result, index) => (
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

                {result.strengths.length > 0 && (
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

                {result.improvements.length > 0 && (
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

          <div className="interview-tag">Practice Mode</div>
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
            <span>Difficulty</span>
            <h3>{difficulty}</h3>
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
          </div>

          <h1>{questions[currentQuestion]}</h1>

          <p className="question-description">
            Take your time and explain your answer clearly. Try to include
            examples where possible.
          </p>

          <div className="answer-input-area">
            <label htmlFor="answer">Your Answer</label>

            <textarea
              id="answer"
              value={currentAnswer}
              onChange={handleAnswerChange}
              placeholder="Type your answer here..."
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
                Take your time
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
                ? "Saving Interview..."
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
