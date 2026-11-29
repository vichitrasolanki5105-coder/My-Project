import { useState, useEffect } from "react";
import {
  Bot,
  ArrowRight,
  Sparkles,
} from "lucide-react";

import "./App.css";
import Dashboard from "./pages/Dashboard";
import InterviewSetup from "./pages/InterviewSetup";
import InterviewPage from "./pages/InterviewPage";
import Navbar from "./components/Navbar";
import HeroCarousel from "./components/HeroCarousel";
import FeaturesSection from "./components/FeaturesSection";
import HowItWorksSection from "./components/HowItWorksSection";
import PricingSection from "./components/PricingSection";
import AuthModal from "./components/AuthModal";

function App() {
  const [authPage, setAuthPage] = useState(null);
  const [showPassword, setShowPassword] = useState(false);

  const [showDashboard, setShowDashboard] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [showInterview, setShowInterview] = useState(false);

  const [interviewDetails, setInterviewDetails] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });

  useEffect(() => {
    if (showDashboard || showSetup || showInterview) return undefined;

    const sections = document.querySelectorAll(".reveal-section");
    if (!sections.length) return undefined;

    const reducedMotion =
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      sections.forEach((section) => section.classList.add("is-visible"));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    sections.forEach((section) => observer.observe(section));

    return () => observer.disconnect();
  }, [showDashboard, showSetup, showInterview]);

  const openLogin = () => {
    setAuthPage("login");
    setFormData({
      name: "",
      email: "",
      password: "",
    });
  };

  const openSignup = () => {
    setAuthPage("signup");
    setFormData({
      name: "",
      email: "",
      password: "",
    });
  };

  const closeAuth = () => {
    setAuthPage(null);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  };

  // REAL SIGNUP AND LOGIN API
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.email || !formData.password) {
      alert("Please fill all required fields.");
      return;
    }

    if (authPage === "signup" && !formData.name.trim()) {
      alert("Please enter your name.");
      return;
    }

    try {
      const endpoint =
        authPage === "signup"
          ? "http://localhost:5000/api/auth/signup"
          : "http://localhost:5000/api/auth/login";

      const requestData =
        authPage === "signup"
          ? {
              name: formData.name.trim(),
              email: formData.email.trim().toLowerCase(),
              password: formData.password,
            }
          : {
              email: formData.email.trim().toLowerCase(),
              password: formData.password,
            };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestData),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Authentication failed.");
        return;
      }

      // Save login information for this browser session
      sessionStorage.setItem("token", data.token);
      sessionStorage.setItem("user", JSON.stringify(data.user));

      setFormData({
        name: data.user.name,
        email: data.user.email,
        password: "",
      });

      setAuthPage(null);
      setShowDashboard(true);

      alert(data.message);

    } catch (error) {
      console.error("Authentication Error:", error);

      alert(
        "Backend connection failed. Please check whether your backend server is running."
      );
    }
  };

  const handleSocialAuth = () => {
    alert("Google and social login will be connected separately.");
  };

  const handleOpenDashboard = () => {
    setShowDashboard(true);
  };

  const handleStartSetup = () => {
    setShowDashboard(false);
    setShowSetup(true);
  };

  const handleStartInterview = (details) => {
    setInterviewDetails(details);
    setShowSetup(false);
    setShowInterview(true);
  };

  const handleBackToSetup = () => {
    setShowInterview(false);
    setShowSetup(true);
  };

  const handleBackToDashboard = () => {
    setShowSetup(false);
    setShowDashboard(true);
  };

  // Interview Page
  if (showInterview) {
    return (
      <InterviewPage
        details={interviewDetails}
        onBack={handleBackToSetup}
      />
    );
  }

  // Interview Setup Page
  if (showSetup) {
    return (
      <InterviewSetup
        onBack={handleBackToDashboard}
        onStart={handleStartInterview}
      />
    );
  }

  // Dashboard Page
  if (showDashboard) {
    return (
      <Dashboard
        userName={
          formData.name ||
          formData.email?.split("@")[0] ||
          "Candidate"
        }
        onBackHome={() => setShowDashboard(false)}
        onStartInterview={handleStartSetup}
      />
    );
  }

  // Landing Page
  return (
    <div className="website">
      <Navbar
        onOpenDashboard={handleOpenDashboard}
        onOpenLogin={openLogin}
        onOpenSignup={openSignup}
      />

      <main>
        <HeroCarousel
          onOpenSignup={openSignup}
          onOpenDashboard={handleOpenDashboard}
        />

        <FeaturesSection />

        <HowItWorksSection onGetStarted={openSignup} />

        <PricingSection onSelectPlan={openSignup} />

        <section className="cta-section reveal-section">
          <div className="cta-card">
            <div className="cta-glow" aria-hidden="true" />

            <span className="section-pill">
              <Sparkles size={14} />
              READY TO LEVEL UP?
            </span>

            <h2>
              Start Practicing With Your{" "}
              <span className="gradient-text">
                Personal AI Coach
              </span>
            </h2>

            <p>
              Take control of your interview preparation today—practice realistic
              questions, get instant AI feedback, and walk into every interview
              confident.
            </p>

            <div className="cta-actions">
              <button
                type="button"
                className="primary-btn"
                onClick={openSignup}
              >
                <span>Get Started for Free</span>
                <ArrowRight size={18} />
              </button>

              <button
                type="button"
                className="secondary-btn"
                onClick={handleOpenDashboard}
              >
                <span>Explore Dashboard</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <a href="#home" className="logo">
            <div className="logo-icon">
              <Bot size={20} />
            </div>

            <span>
              AI <span className="logo-highlight">Interviewer</span>
            </span>
          </a>

          <div className="footer-links">
            <a href="#home">Home</a>
            <a href="#features">Features</a>
            <a href="#how-it-works">How It Works</a>
            <a href="#pricing">Pricing</a>
          </div>

          <p className="footer-copy">
            © 2026 InterviewAI. Practice smarter, interview better.
          </p>
        </div>
      </footer>

      {authPage && (
        <AuthModal
          authPage={authPage}
          formData={formData}
          showPassword={showPassword}
          onTogglePassword={() =>
            setShowPassword((prev) => !prev)
          }
          onChange={handleChange}
          onSubmit={handleSubmit}
          onClose={closeAuth}
          onSwitchToLogin={openLogin}
          onSwitchToSignup={openSignup}
          onSocialAuth={handleSocialAuth}
        />
      )}
    </div>
  );
}

export default App;