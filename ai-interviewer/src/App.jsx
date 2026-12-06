import { useState, useEffect, useCallback } from "react";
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

import {
  getAuthToken,
  getStoredUser,
  setAuthSession,
  clearAuthSession,
  signupApi,
  loginApi,
  getMeApi,
} from "./utils/api";

function App() {
  const [user, setUser] = useState(() =>
    getAuthToken() ? getStoredUser() : null
  );

  const [authPage, setAuthPage] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Verify token before displaying protected pages
  const [authChecking, setAuthChecking] = useState(
    () => Boolean(getAuthToken())
  );

  const [showDashboard, setShowDashboard] = useState(() => {
    try {
      return (
        Boolean(getAuthToken()) &&
        sessionStorage.getItem("interviewAI_view") === "dashboard"
      );
    } catch {
      return false;
    }
  });

  const [showSetup, setShowSetup] = useState(false);
  const [showInterview, setShowInterview] = useState(false);

  const [interviewDetails, setInterviewDetails] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });

  // LOGOUT
  const handleLogout = useCallback(() => {
    clearAuthSession();

    try {
      sessionStorage.removeItem("interviewAI_view");
    } catch {
      // Ignore storage errors
    }

    setUser(null);
    setAuthPage(null);
    setAuthError("");
    setShowInterview(false);
    setShowSetup(false);
    setShowDashboard(false);
    setInterviewDetails(null);
  }, []);

  // VERIFY JWT TOKEN ON PAGE LOAD / REFRESH
  useEffect(() => {
    const token = getAuthToken();

    if (!token) {
      setAuthChecking(false);
      return undefined;
    }

    let active = true;

    getMeApi()
      .then((data) => {
        if (!active) return;

        setUser(data.user);
        setAuthSession(token, data.user);
      })
      .catch(() => {
        if (!active) return;

        handleLogout();
      })
      .finally(() => {
        if (active) {
          setAuthChecking(false);
        }
      });

    return () => {
      active = false;
    };
  }, [handleLogout]);

  // SCROLL REVEAL OBSERVER
  useEffect(() => {
    if (showDashboard || showSetup || showInterview) return undefined;

    const sections = document.querySelectorAll(".reveal-section");

    if (!sections.length) return undefined;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      sections.forEach((section) =>
        section.classList.add("is-visible")
      );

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

  // NAVIGATE TO DASHBOARD
  const navigateToDashboard = () => {
    if (!user && !getAuthToken()) {
      openLogin("Please sign in to access your dashboard.");
      return;
    }

    try {
      sessionStorage.setItem("interviewAI_view", "dashboard");
    } catch {
      // Ignore storage errors
    }

    setShowInterview(false);
    setShowSetup(false);
    setShowDashboard(true);
  };

  // NAVIGATE TO HOME
  const navigateToHome = () => {
    try {
      sessionStorage.setItem("interviewAI_view", "home");
    } catch {
      // Ignore storage errors
    }

    setShowInterview(false);
    setShowSetup(false);
    setShowDashboard(false);
  };

  // OPEN LOGIN
  const openLogin = (message = "") => {
    setAuthError(typeof message === "string" ? message : "");

    setAuthPage("login");

    setFormData({
      name: "",
      email: "",
      password: "",
    });
  };

  // OPEN SIGNUP
  const openSignup = () => {
    setAuthError("");
    setAuthPage("signup");

    setFormData({
      name: "",
      email: "",
      password: "",
    });
  };

  // CLOSE AUTH MODAL
  const closeAuth = () => {
    if (authLoading) return;

    setAuthError("");
    setAuthPage(null);
  };

  // FORM CHANGE
  const handleChange = (e) => {
    const { name, value } = e.target;

    if (authError) setAuthError("");

    setFormData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  };

  // SIGNUP AND LOGIN
  const handleSubmit = async (e) => {
    e.preventDefault();

    setAuthError("");

    const trimmedEmail = formData.email.trim();
    const trimmedName = formData.name.trim();

    if (!trimmedEmail || !formData.password) {
      setAuthError("Please fill in all required fields.");
      return;
    }

    if (authPage === "signup") {
      if (!trimmedName) {
        setAuthError("Please enter your full name.");
        return;
      }

      if (formData.password.length < 6) {
        setAuthError("Password must be at least 6 characters.");
        return;
      }
    }

    setAuthLoading(true);

    try {
      const response =
        authPage === "signup"
          ? await signupApi({
              name: trimmedName,
              email: trimmedEmail,
              password: formData.password,
            })
          : await loginApi({
              email: trimmedEmail,
              password: formData.password,
            });

      setAuthSession(response.token, response.user);

      setUser(response.user);

      setFormData({
        name: response.user.name || "",
        email: response.user.email || "",
        password: "",
      });

      setAuthPage(null);

      navigateToDashboard();

    } catch (error) {
      setAuthError(
        error.message || "Authentication failed. Please try again."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  // OPEN DASHBOARD WITH AUTHENTICATION CHECK
  const handleOpenDashboard = () => {
    if (!user || !getAuthToken()) {
      openLogin("Please sign in to access your personal dashboard.");
      return;
    }

    navigateToDashboard();
  };

  // START INTERVIEW SETUP WITH AUTHENTICATION CHECK
  const handleStartSetup = () => {
    if (!user || !getAuthToken()) {
      openLogin("Please sign in to start an interview.");
      return;
    }

    setShowDashboard(false);
    setShowSetup(true);
  };

  // START INTERVIEW
  const handleStartInterview = (details) => {
    if (!user || !getAuthToken()) {
      handleLogout();
      openLogin("Please sign in to continue.");
      return;
    }

    setInterviewDetails(details);
    setShowSetup(false);
    setShowInterview(true);
  };

  // BACK TO SETUP
  const handleBackToSetup = () => {
    if (!user || !getAuthToken()) {
      handleLogout();
      return;
    }

    setShowInterview(false);
    setShowSetup(true);
  };

  // BACK TO DASHBOARD
  const handleBackToDashboard = () => {
    navigateToDashboard();
  };

  // WAIT UNTIL TOKEN VERIFICATION COMPLETES
  if (authChecking) {
    return null;
  }

  // INTERVIEW PAGE
  if (showInterview && user && getAuthToken()) {
    return (
      <InterviewPage
        details={interviewDetails}
        onBack={handleBackToSetup}
        onDashboard={handleBackToDashboard}
        onAuthExpired={handleLogout}
      />
    );
  }

  // INTERVIEW SETUP PAGE
  if (showSetup && user && getAuthToken()) {
    return (
      <InterviewSetup
        onBack={handleBackToDashboard}
        onStart={handleStartInterview}
        onAuthExpired={handleLogout}
      />
    );
  }

  // DASHBOARD PAGE
  if (showDashboard && user && getAuthToken()) {
    return (
      <Dashboard
        user={user}
        onBackHome={navigateToHome}
        onLogout={handleLogout}
        onStartInterview={handleStartSetup}
      />
    );
  }

  // LANDING PAGE
  return (
    <div className="website">
      <Navbar
        user={user}
        onOpenDashboard={handleOpenDashboard}
        onOpenLogin={() => openLogin("")}
        onOpenSignup={openSignup}
        onLogout={handleLogout}
      />

      <main>
        <HeroCarousel
          onOpenSignup={user ? handleStartSetup : openSignup}
          onOpenDashboard={handleOpenDashboard}
        />

        <FeaturesSection />

        <HowItWorksSection
          onGetStarted={user ? handleStartSetup : openSignup}
        />

        <PricingSection
          onSelectPlan={user ? handleStartSetup : openSignup}
        />

        {/* Bottom CTA Section */}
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
                onClick={user ? handleStartSetup : openSignup}
              >
                <span>
                  {user ? "Start New Interview" : "Get Started for Free"}
                </span>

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

      {/* FOOTER */}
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

      {/* LOGIN / SIGNUP MODAL */}
      {authPage && (
        <AuthModal
          authPage={authPage}
          formData={formData}
          showPassword={showPassword}
          authLoading={authLoading}
          authError={authError}
          onTogglePassword={() =>
            setShowPassword((prev) => !prev)
          }
          onChange={handleChange}
          onSubmit={handleSubmit}
          onClose={closeAuth}
          onSwitchToLogin={() => openLogin("")}
          onSwitchToSignup={openSignup}
        />
      )}
    </div>
  );
}

export default App;