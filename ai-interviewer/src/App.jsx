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
import PracticeMode from "./pages/PracticeMode";
import Leaderboard from "./pages/Leaderboard";
import LearningRoadmap from "./pages/LearningRoadmap";
import AdminPanel from "./pages/AdminPanel";
import InterviewReportPage from "./pages/InterviewReportPage";
import AssessmentFlow from "./components/AssessmentFlow";
import Navbar from "./components/Navbar";
import HeroCarousel from "./components/HeroCarousel";
import FeaturesSection from "./components/FeaturesSection";
import HowItWorksSection from "./components/HowItWorksSection";
import PricingSection from "./components/PricingSection";
import AuthModal from "./components/AuthModal";
import ResetPasswordModal from "./components/ResetPasswordModal";
import ProtectedRoute from "./components/ProtectedRoute";

import {
  getAuthToken,
  getStoredUser,
  setAuthSession,
  clearAuthSession,
  signupApi,
  loginApi,
  getMeApi,
  getActiveCodingSessionApi,
  getActiveAssessmentApi,
  exitCodingSessionApi,
} from "./utils/api";

const PROTECTED_PATHS = ["/dashboard", "/setup", "/interview", "/practice", "/leaderboard", "/roadmap", "/admin"];

function isProtectedPath(pathname) {
  return PROTECTED_PATHS.includes(String(pathname || "").toLowerCase());
}

function App() {
  const [user, setUser] = useState(() =>
    getAuthToken() ? getStoredUser() : null
  );

  const [authPage, setAuthPage] = useState(() => {
    if (
      typeof window !== "undefined" &&
      isProtectedPath(window.location.pathname) &&
      !getAuthToken()
    ) {
      return "login";
    }
    return null;
  });
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(() => {
    if (
      typeof window !== "undefined" &&
      isProtectedPath(window.location.pathname) &&
      !getAuthToken()
    ) {
      return "Please sign in to access your dashboard.";
    }
    try {
      if (typeof window !== "undefined") {
        const oauthErr = new URLSearchParams(window.location.search).get("oauthError");
        if (oauthErr) return oauthErr;
      }
    } catch {
      // ignore
    }
    return "";
  });

  // Verify token before displaying protected pages
  const [authChecking, setAuthChecking] = useState(
    () => Boolean(getAuthToken())
  );

  const [showDashboard, setShowDashboard] = useState(() => {
    try {
      if (!getAuthToken()) return false;
      const path =
        typeof window !== "undefined" ? window.location.pathname.toLowerCase() : "";
      return (
        path === "/dashboard" ||
        sessionStorage.getItem("interviewAI_view") === "dashboard"
      );
    } catch {
      return false;
    }
  });

  const [showSetup, setShowSetup] = useState(false);
  const [showInterview, setShowInterview] = useState(false);
  const [showPractice, setShowPractice] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showRoadmap, setShowRoadmap] = useState(false);
  const [roadmapAutoContinue, setRoadmapAutoContinue] = useState(false);
  const [showAdmin, setShowAdmin] = useState(() => {
    try {
      if (!getAuthToken()) return false;
      const stored = getStoredUser();
      const path =
        typeof window !== "undefined" ? window.location.pathname.toLowerCase() : "";
      return path === "/admin" && stored?.role === "admin" && stored?.isAdmin === true;
    } catch {
      return false;
    }
  });
  const [reportInterviewId, setReportInterviewId] = useState("");
  const [resetToken, setResetToken] = useState(() => {
    try {
      if (typeof window === "undefined") return "";
      return new URLSearchParams(window.location.search).get("resetToken") || "";
    } catch {
      return "";
    }
  });

  const [interviewDetails, setInterviewDetails] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
  });

  const resetProtectedViews = useCallback(() => {
    setShowInterview(false);
    setShowSetup(false);
    setShowDashboard(false);
    setShowPractice(false);
    setShowLeaderboard(false);
    setShowRoadmap(false);
    setShowAdmin(false);
    setReportInterviewId("");
    setInterviewDetails(null);

    if (
      typeof window !== "undefined" &&
      isProtectedPath(window.location.pathname)
    ) {
      window.history.replaceState(null, "", "/");
    }
  }, []);

  // LOGOUT
  const handleLogout = useCallback(() => {
    clearAuthSession();
    setUser(null);
    setAuthPage(null);
    setAuthError("");
    resetProtectedViews();
  }, [resetProtectedViews]);

  // REDIRECT UNAUTHORIZED ACCESS TO LOGIN
  const handleUnauthorizedRedirect = useCallback(() => {
    clearAuthSession();
    setUser(null);
    resetProtectedViews();
    setAuthError("Please sign in to access your personal dashboard.");
    setAuthPage("login");
  }, [resetProtectedViews]);

  const restoreActiveAssessment = useCallback(async () => {
    try {
      const data = await getActiveAssessmentApi();
      if (data?.active && data?.assessment?.assessmentId) {
        setInterviewDetails({
          type: "3-Stage Assessment",
          interviewMode: "assessment",
          role: data.assessment.role,
          difficulty: data.assessment.difficulty,
          codingLanguage: data.assessment.codingLanguage,
          assessment: data.assessment,
        });
        setShowDashboard(false);
        setShowSetup(false);
        setShowInterview(true);
        return true;
      }
    } catch {
      // Ignore if no active 3-stage assessment
    }
    return false;
  }, []);

  const restoreActiveCodingSession = useCallback(async () => {
    try {
      const data = await getActiveCodingSessionApi();
      if (data?.active && data?.session?.questionList?.length > 0) {
        const s = data.session;
        setInterviewDetails({
          ...(s.config || {}),
          type: "Coding",
          interviewMode: "coding",
          questionList: s.questionList,
          questionStates: s.questionStates || [],
          initialQuestionIndex: s.initialQuestionIndex ?? 0,
          resumePersonalization: s.resumePersonalization || null,
          codingNotice: s.notice || "",
          source: s.resumePersonalization?.resumeUsed ? "resume" : "standard",
        });
        setShowDashboard(false);
        setShowSetup(false);
        setShowInterview(true);
        return true;
      }
    } catch {
      // Ignore if no active coding session
    }
    return false;
  }, []);

  // VERIFY JWT TOKEN (OR OAUTH CALLBACK TOKEN) ON PAGE LOAD / REFRESH
  useEffect(() => {
    let oauthToken = "";
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        oauthToken = params.get("oauthToken") || "";
        const oauthErr = params.get("oauthError") || "";
        if (oauthToken || oauthErr) {
          params.delete("oauthToken");
          params.delete("oauthError");
          const qs = params.toString();
          window.history.replaceState(null, "", `${window.location.pathname || "/"}${qs ? `?${qs}` : ""}`);
          if (oauthToken) {
            setAuthSession(oauthToken, null);
          }
          if (oauthErr) {
            Promise.resolve().then(() => setAuthPage("login"));
          }
        }
      } catch {
        // ignore URL parse errors
      }
    }

    if (
      typeof window !== "undefined" &&
      isProtectedPath(window.location.pathname) &&
      !getAuthToken()
    ) {
      window.history.replaceState(null, "", "/");
    }

    const token = oauthToken || getAuthToken();
    if (!token) {
      Promise.resolve().then(() => setAuthChecking(false));
      return undefined;
    }

    let active = true;

    getMeApi()
      .then(async (data) => {
        if (!active) return;

        setUser(data.user);
        setAuthSession(token, data.user);
        if (oauthToken) {
          setAuthPage(null);
          setAuthError("");
          setShowDashboard(false);
          setShowSetup(false);
          setShowInterview(false);
          try {
            sessionStorage.setItem("interviewAI_view", "home");
          } catch {
            // ignore
          }
          if (typeof window !== "undefined" && window.location.pathname !== "/") {
            window.history.replaceState(null, "", "/");
          }
        } else {
          const restoredAssessment = await restoreActiveAssessment();
          if (!restoredAssessment) {
            await restoreActiveCodingSession();
          }
        }
      })
      .catch(() => {
        if (!active) return;

        handleUnauthorizedRedirect();
      })
      .finally(() => {
        if (active) {
          setAuthChecking(false);
        }
      });

    return () => {
      active = false;
    };
  }, [handleUnauthorizedRedirect, restoreActiveAssessment, restoreActiveCodingSession]);

  // PREVENT PROTECTED URL ACCESS VIA BROWSER HISTORY NAVIGATION
  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      if (isProtectedPath(path)) {
        if (!getAuthToken() || !getStoredUser()) {
          handleUnauthorizedRedirect();
        } else {
          setShowInterview(false);
          setShowSetup(false);
          setShowDashboard(true);
        }
      } else {
        setShowInterview(false);
        setShowSetup(false);
        setShowDashboard(false);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [handleUnauthorizedRedirect]);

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

  // NAVIGATE TO DASHBOARD
  const navigateToDashboard = () => {
    if (!getAuthToken() || !getStoredUser()) {
      handleUnauthorizedRedirect();
      return;
    }

    try {
      sessionStorage.setItem("interviewAI_view", "dashboard");
    } catch {
      // Ignore storage errors
    }

    if (typeof window !== "undefined" && window.location.pathname !== "/dashboard") {
      window.history.pushState(null, "", "/dashboard");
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

    if (typeof window !== "undefined" && window.location.pathname !== "/") {
      window.history.pushState(null, "", "/");
    }

    setShowInterview(false);
    setShowSetup(false);
    setShowDashboard(false);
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
      const restoredAssessment = await restoreActiveAssessment();
      const resumed = restoredAssessment
        ? true
        : await restoreActiveCodingSession();
      if (!resumed) {
        navigateToHome();
      }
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
      handleUnauthorizedRedirect();
      return;
    }

    if (typeof window !== "undefined" && window.location.pathname !== "/interview") {
      window.history.pushState(null, "", "/interview");
    }

    setInterviewDetails(details);
    setShowSetup(false);
    setShowInterview(true);
  };

  // BACK TO SETUP (EXIT ACTIVE TEST)
  const handleBackToSetup = async () => {
    if (!user || !getAuthToken()) {
      handleUnauthorizedRedirect();
      return;
    }

    if (interviewDetails?.codingSessionId) {
      try {
        await exitCodingSessionApi(interviewDetails.codingSessionId);
      } catch {
        // Non-fatal
      }
    }

    setShowInterview(false);
    setShowSetup(true);
  };

  const handleOpenPractice = () => {
    if (!user || !getAuthToken()) {
      openLogin("Please sign in to access Practice Mode.");
      return;
    }
    if (typeof window !== "undefined" && window.location.pathname !== "/practice") {
      window.history.pushState(null, "", "/practice");
    }
    setShowDashboard(false);
    setShowSetup(false);
    setShowInterview(false);
    setShowLeaderboard(false);
    setShowPractice(true);
  };

  const handleOpenLeaderboard = () => {
    if (!user || !getAuthToken()) {
      openLogin("Please sign in to view the Leaderboard.");
      return;
    }
    if (typeof window !== "undefined" && window.location.pathname !== "/leaderboard") {
      window.history.pushState(null, "", "/leaderboard");
    }
    setShowDashboard(false);
    setShowSetup(false);
    setShowInterview(false);
    setShowPractice(false);
    setShowLeaderboard(true);
  };

  const handleOpenRoadmap = (autoContinue = false) => {
    if (!user || !getAuthToken()) {
      openLogin("Please sign in to access your Learning Roadmap.");
      return;
    }
    const shouldContinue = autoContinue === true;
    setRoadmapAutoContinue(shouldContinue);
    if (typeof window !== "undefined" && window.location.pathname !== "/roadmap") {
      window.history.pushState(null, "", "/roadmap");
    }
    setShowDashboard(false);
    setShowSetup(false);
    setShowInterview(false);
    setShowPractice(false);
    setShowLeaderboard(false);
    setShowRoadmap(true);
  };

  const handleOpenAdmin = () => {
    if (!user || !getAuthToken()) {
      openLogin("Please sign in with an admin account.");
      return;
    }
    if (user.role !== "admin" || user.isAdmin !== true) {
      setAuthError("Admin privileges are required to access the Admin Panel.");
      handleBackToDashboard();
      return;
    }
    if (typeof window !== "undefined" && window.location.pathname !== "/admin") {
      window.history.pushState(null, "", "/admin");
    }
    setShowDashboard(false);
    setShowSetup(false);
    setShowInterview(false);
    setShowPractice(false);
    setShowLeaderboard(false);
    setShowRoadmap(false);
    setShowAdmin(true);
  };

  const handleViewReport = (interviewId) => {
    if (!user || !getAuthToken()) {
      openLogin("Please sign in to view your interview report.");
      return;
    }
    setShowDashboard(false);
    setShowSetup(false);
    setShowInterview(false);
    setShowPractice(false);
    setShowLeaderboard(false);
    setShowRoadmap(false);
    setShowAdmin(false);
    setReportInterviewId(String(interviewId));
  };

  // BACK TO DASHBOARD
  const handleBackToDashboard = () => {
    setShowPractice(false);
    setShowLeaderboard(false);
    setShowRoadmap(false);
    setShowAdmin(false);
    setReportInterviewId("");
    navigateToDashboard();
  };

  // WAIT UNTIL TOKEN VERIFICATION COMPLETES
  if (authChecking) {
    return null;
  }

  // INTERVIEW PAGE (PROTECTED)
  if (showInterview) {
    return (
      <ProtectedRoute user={user} onUnauthorized={handleUnauthorizedRedirect}>
        {interviewDetails?.interviewMode === "assessment" &&
        interviewDetails?.assessment ? (
          <AssessmentFlow
            key={interviewDetails.assessment.assessmentId}
            initialAssessment={interviewDetails.assessment}
            onBack={handleBackToSetup}
            onDashboard={handleBackToDashboard}
            onAuthExpired={handleUnauthorizedRedirect}
          />
        ) : (
          <InterviewPage
            details={interviewDetails}
            onBack={handleBackToSetup}
            onDashboard={handleBackToDashboard}
            onAuthExpired={handleUnauthorizedRedirect}
          />
        )}
      </ProtectedRoute>
    );
  }

  // INTERVIEW SETUP PAGE (PROTECTED)
  if (showSetup) {
    return (
      <ProtectedRoute user={user} onUnauthorized={handleUnauthorizedRedirect}>
        <InterviewSetup
          onBack={handleBackToDashboard}
          onStart={handleStartInterview}
          onAuthExpired={handleUnauthorizedRedirect}
        />
      </ProtectedRoute>
    );
  }

  // ADMIN PANEL PAGE (STRICTLY ADMIN-ONLY)
  if (showAdmin) {
    if (!user || user.role !== "admin" || user.isAdmin !== true) {
      return (
        <ProtectedRoute user={user} onUnauthorized={handleUnauthorizedRedirect}>
          <Dashboard
            user={user}
            onBackHome={navigateToHome}
            onLogout={handleLogout}
            onStartInterview={handleStartSetup}
            onOpenRoadmap={handleOpenRoadmap}
          />
        </ProtectedRoute>
      );
    }
    return (
      <ProtectedRoute user={user} onUnauthorized={handleUnauthorizedRedirect}>
        <AdminPanel
          user={user}
          onBackHome={() => {
            setShowAdmin(false);
            navigateToHome();
          }}
          onOpenDashboard={handleBackToDashboard}
          onLogout={handleLogout}
        />
      </ProtectedRoute>
    );
  }

  // LEARNING ROADMAP PAGE (PROTECTED)
  if (showRoadmap) {
    return (
      <ProtectedRoute user={user} onUnauthorized={handleUnauthorizedRedirect}>
        <LearningRoadmap
          autoContinue={roadmapAutoContinue}
          onBackHome={() => {
            setShowRoadmap(false);
            setRoadmapAutoContinue(false);
            navigateToHome();
          }}
          onOpenPractice={() => {
            setShowRoadmap(false);
            handleOpenPractice();
          }}
          onOpenMockInterview={() => {
            setShowRoadmap(false);
            handleStartSetup();
          }}
          onOpenLeaderboard={() => {
            setShowRoadmap(false);
            handleOpenLeaderboard();
          }}
          onOpenDashboard={handleBackToDashboard}
          onAuthExpired={handleUnauthorizedRedirect}
        />
      </ProtectedRoute>
    );
  }

  // LEADERBOARD PAGE (PROTECTED)
  if (showLeaderboard) {
    return (
      <ProtectedRoute user={user} onUnauthorized={handleUnauthorizedRedirect}>
        <Leaderboard
          user={user}
          onBackHome={() => {
            setShowLeaderboard(false);
            navigateToHome();
          }}
          onOpenPractice={handleOpenPractice}
          onStartInterview={() => {
            setShowLeaderboard(false);
            handleStartSetup();
          }}
          onOpenDashboard={handleBackToDashboard}
          onAuthExpired={handleUnauthorizedRedirect}
        />
      </ProtectedRoute>
    );
  }

  // PRACTICE MODE PAGE (PROTECTED)
  if (showPractice) {
    return (
      <ProtectedRoute user={user} onUnauthorized={handleUnauthorizedRedirect}>
        <PracticeMode
          user={user}
          onBackHome={() => {
            setShowPractice(false);
            navigateToHome();
          }}
          onOpenMockInterview={() => {
            setShowPractice(false);
            handleStartSetup();
          }}
          onOpenLeaderboard={handleOpenLeaderboard}
          onOpenDashboard={handleBackToDashboard}
          onAuthExpired={handleUnauthorizedRedirect}
        />
      </ProtectedRoute>
    );
  }

  // INTERVIEW REPORT & PDF PAGE (PROTECTED, OWNER-ONLY VIA API)
  if (reportInterviewId) {
    return (
      <ProtectedRoute user={user} onUnauthorized={handleUnauthorizedRedirect}>
        <InterviewReportPage
          interviewId={reportInterviewId}
          user={user}
          onBackToDashboard={handleBackToDashboard}
          onAuthExpired={handleUnauthorizedRedirect}
        />
      </ProtectedRoute>
    );
  }

  // DASHBOARD PAGE (PROTECTED)
  if (showDashboard) {
    return (
      <ProtectedRoute user={user} onUnauthorized={handleUnauthorizedRedirect}>
        <Dashboard
          user={user}
          onBackHome={navigateToHome}
          onLogout={handleLogout}
          onStartInterview={handleStartSetup}
          onOpenRoadmap={handleOpenRoadmap}
          onViewReport={handleViewReport}
        />
      </ProtectedRoute>
    );
  }

  // LANDING PAGE
  return (
    <div className="website">
      <Navbar
        user={user}
        authChecking={authChecking}
        onOpenPractice={handleOpenPractice}
        onOpenRoadmap={handleOpenRoadmap}
        onOpenLeaderboard={handleOpenLeaderboard}
        onOpenAdmin={handleOpenAdmin}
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
          onAuthSuccess={(token, verifiedUser) => {
            setAuthSession(token, verifiedUser);
            setUser(verifiedUser);
            setAuthPage(null);
            setAuthError("");
            setFormData({
              name: verifiedUser.name || "",
              email: verifiedUser.email || "",
              password: "",
            });
            navigateToHome();
          }}
          onClose={closeAuth}
          onSwitchToLogin={() => openLogin("")}
          onSwitchToSignup={openSignup}
        />
      )}

      {/* PASSWORD RESET MODAL (FROM EMAIL LINK) */}
      {resetToken && (
        <ResetPasswordModal
          token={resetToken}
          onClose={() => {
            setResetToken("");
            window.history.replaceState(null, "", window.location.pathname || "/");
          }}
          onSuccess={() => {
            setResetToken("");
            window.history.replaceState(null, "", "/");
            openLogin("");
          }}
        />
      )}
    </div>
  );
}

export default App;
