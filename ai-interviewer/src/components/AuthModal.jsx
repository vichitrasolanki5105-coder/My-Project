import { useState, useEffect } from "react";
import {
  Bot,
  Mail,
  LockKeyhole,
  UserRound,
  Eye,
  EyeOff,
  X,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Brain,
  Sparkles,
  TrendingUp,
  ShieldCheck,
  KeyRound,
} from "lucide-react";
import {
  forgotPasswordApi,
  getOAuthStartUrl,
  sendSignupOtpApi,
  verifySignupOtpApi,
} from "../utils/api";

const AUTH_HIGHLIGHTS = [
  {
    icon: Brain,
    title: "Role-Based Questions",
    desc: "Tailored Technical & HR interview prompts.",
  },
  {
    icon: Sparkles,
    title: "Instant AI Feedback",
    desc: "Pinpoint strengths and sharpen weak spots.",
  },
  {
    icon: TrendingUp,
    title: "Progress Analytics",
    desc: "Track your readiness score over time.",
  },
];

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.6 12 2.6 6.8 2.6 2.6 6.8 2.6 12s4.2 9.4 9.4 9.4c5.4 0 9-3.8 9-9.1 0-.6-.1-1.1-.2-1.6H12z"
      />
      <path
        fill="#34A853"
        d="M3.7 7.4l3.2 2.3C7.8 7.5 9.7 6 12 6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.6 12 2.6 8.3 2.6 5.1 4.7 3.7 7.4z"
      />
      <path
        fill="#FBBC05"
        d="M12 21.4c2.5 0 4.7-.8 6.3-2.3l-2.9-2.4c-.8.6-1.9 1-3.4 1-3.8 0-5.1-2.6-5.4-3.8l-3.2 2.5c1.5 3 4.6 5 8.6 5z"
      />
      <path
        fill="#4285F4"
        d="M21 12.3c0-.6-.1-1.1-.2-1.6H12v3.9h5.4c-.3 1.2-1 2.2-2 2.9l2.9 2.4c1.7-1.6 2.7-4 2.7-7.6z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.9 1.57 2.35 1.12 2.92.85.09-.66.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.3 9.3 0 0 1 12 6.84c.85 0 1.71.12 2.51.34 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.94-2.34 4.81-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.6.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2z" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <rect width="24" height="24" rx="4" fill="#0A66C2" />
      <path
        fill="#FFFFFF"
        d="M7.5 9.5H5V18h2.5V9.5zm-1.25-4A1.45 1.45 0 0 0 4.8 6.95c0 .8.65 1.45 1.45 1.45.8 0 1.45-.65 1.45-1.45A1.45 1.45 0 0 0 6.25 5.5zM19 13.1c0-2.4-1.28-3.8-3.35-3.8-1.55 0-2.25.85-2.65 1.45V9.5h-2.5c.03.8 0 8.5 0 8.5H13v-4.75c0-.25.02-.5.1-.68.2-.5.66-1.02 1.45-1.02 1.02 0 1.45.77 1.45 1.9V18H19v-4.9z"
      />
    </svg>
  );
}

function fmtCountdown(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function AuthModal({
  authPage,
  formData,
  showPassword,
  authLoading,
  authError,
  onTogglePassword,
  onChange,
  onSubmit,
  onAuthSuccess,
  onClose,
  onSwitchToLogin,
  onSwitchToSignup,
}) {
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");
  const [otpError, setOtpError] = useState("");
  const [expiresLeft, setExpiresLeft] = useState(0);
  const [cooldownLeft, setCooldownLeft] = useState(0);

  const [resetSent, setResetSent] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetMsg, setResetMsg] = useState("");
  const [resetErr, setResetErr] = useState("");

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !authLoading && !otpBusy) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, authLoading, otpBusy]);

  useEffect(() => {
    if (!otpSent || (expiresLeft <= 0 && cooldownLeft <= 0)) return undefined;
    const timer = setInterval(() => {
      setExpiresLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setCooldownLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpSent, expiresLeft, cooldownLeft]);

  const isSignup = authPage === "signup";

  const resetLocalMessages = () => {
    setResetSent(false);
    setResetMsg("");
    setResetErr("");
    setOtpSent(false);
    setOtpCode("");
    setOtpMessage("");
    setOtpError("");
    setExpiresLeft(0);
    setCooldownLeft(0);
  };

  const handleForgotPassword = async () => {
    const email = String(formData?.email || "").trim();
    setResetErr("");
    setResetMsg("");
    if (!email) {
      setResetErr("Enter your email address above first, then click Forgot Password.");
      return;
    }
    setResetBusy(true);
    try {
      const res = await forgotPasswordApi(email);
      setResetSent(true);
      setResetMsg(
        res?.message ||
          "If an account exists with that email, a password reset link has been sent."
      );
    } catch (err) {
      setResetErr(err.message || "Unable to send password reset email.");
    } finally {
      setResetBusy(false);
    }
  };

  const handleSendOtp = async () => {
    setOtpError("");
    setOtpMessage("");
    const name = String(formData?.name || "").trim();
    const email = String(formData?.email || "").trim();
    const password = String(formData?.password || "");

    if (!name || !email || !password || !confirmPassword) {
      setOtpError("Please fill in Full Name, Email Address, Password, and Confirm Password.");
      return;
    }
    if (password.length < 6) {
      setOtpError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setOtpError("Password and Confirm Password do not match.");
      return;
    }

    setOtpBusy(true);
    try {
      const res = await sendSignupOtpApi({
        name,
        email,
        password,
        confirmPassword,
      });
      setOtpSent(true);
      setOtpCode("");
      setExpiresLeft(res?.expiresInSeconds || 300);
      setCooldownLeft(res?.cooldownSeconds || 60);
      setOtpMessage(res?.message || "A 6-digit verification code has been sent to your email.");
    } catch (err) {
      setOtpError(err.message || "Failed to send OTP.");
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setOtpError("");
    setOtpMessage("");

    const cleaned = otpCode.replace(/\D/g, "").slice(0, 6);
    if (cleaned.length !== 6) {
      setOtpError("Please enter the 6-digit verification code.");
      return;
    }

    setOtpBusy(true);
    try {
      const res = await verifySignupOtpApi({
        email: String(formData?.email || "").trim(),
        otp: cleaned,
      });
      if (onAuthSuccess && res?.token && res?.user) {
        onAuthSuccess(res.token, res.user);
      }
    } catch (err) {
      setOtpError(err.message || "OTP verification failed.");
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSocialLogin = (provider) => {
    window.location.href = getOAuthStartUrl(provider);
  };

  const activeError = isSignup ? otpError || authError : authError;
  const busy = authLoading || otpBusy;

  return (
    <div
      className="auth-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="auth-modal auth-modal-split"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="auth-close"
          aria-label="Close authentication modal"
          disabled={busy}
          onClick={onClose}
        >
          <X size={18} />
        </button>

        {/* Left Animated Showcase Card */}
        <aside className="auth-showcase-card" aria-hidden="true">
          <div className="auth-showcase-orb" />
          <div className="auth-showcase-grid" />

          <div className="auth-showcase-top">
            <div className="auth-brand-pill">
              <Bot size={16} />
              <span>AI Interviewer</span>
            </div>

            <h3>
              {isSignup
                ? "Prepare Smarter. Land Offers Faster."
                : "Your AI Coach Is Ready."}
            </h3>
            <p>
              {isSignup
                ? "Join candidates sharpening their technical and behavioral answers with real-time AI feedback."
                : "Jump back into your mock interviews, review saved scores, and track your steady progress."}
            </p>
          </div>

          <div className="auth-feature-cards">
            {AUTH_HIGHLIGHTS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="auth-mini-card"
                  style={{ "--card-delay": `${idx * 90}ms` }}
                >
                  <div className="auth-mini-icon">
                    <Icon size={17} />
                  </div>
                  <div>
                    <strong>{item.title}</strong>
                    <span>{item.desc}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="auth-readiness-card">
            <div className="auth-readiness-badge">
              <ShieldCheck size={15} />
              <span>AI Readiness Boost</span>
            </div>
            <div className="auth-readiness-stats">
              <div>
                <strong>92%</strong>
                <span>Clarity Score</span>
              </div>
              <div className="auth-readiness-divider" />
              <div>
                <strong>+34%</strong>
                <span>Avg Improvement</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Right Form Card */}
        <div className="auth-form-card">
          <div className="auth-mode-tabs" role="tablist" aria-label="Authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={!isSignup}
              disabled={busy}
              className={`auth-mode-tab ${!isSignup ? "is-active" : ""}`}
              onClick={() => {
                resetLocalMessages();
                onSwitchToLogin();
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isSignup}
              disabled={busy}
              className={`auth-mode-tab ${isSignup ? "is-active" : ""}`}
              onClick={() => {
                resetLocalMessages();
                onSwitchToSignup();
              }}
            >
              Sign Up
            </button>
          </div>

          <div key={authPage} className="auth-animated-body">
            <div className="auth-header">
              <h2 id="auth-modal-title">
                {isSignup ? "Create your account" : "Welcome back"}
              </h2>

              <p className="auth-subtitle">
                {isSignup
                  ? otpSent
                    ? "Enter the 6-digit verification code sent to your email"
                    : "Verify your email with OTP to create your account"
                  : "Sign in to continue your interview practice"}
              </p>
            </div>

            {activeError && (
              <div className="auth-error-banner" role="alert">
                <AlertCircle size={16} />
                <span>{activeError}</span>
              </div>
            )}

            {otpMessage && isSignup && (
              <div
                className="auth-error-banner"
                role="status"
                style={{
                  background: "rgba(16, 185, 129, 0.14)",
                  borderColor: "rgba(16, 185, 129, 0.35)",
                  color: "#6ee7b7",
                }}
              >
                <CheckCircle2 size={16} />
                <span>{otpMessage}</span>
              </div>
            )}

            {isSignup ? (
              otpSent ? (
                <form className="auth-form" onSubmit={handleVerifyOtp}>
                  <div className="auth-field">
                    <label htmlFor="auth-otp">6-Digit Verification Code</label>
                    <div className="auth-input-group">
                      <KeyRound size={17} />
                      <input
                        id="auth-otp"
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="Enter 6-digit OTP"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        disabled={otpBusy}
                        style={{ letterSpacing: "0.28em", fontWeight: 700 }}
                        required
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      fontSize: 12.5,
                      color: "#94a3b8",
                      marginTop: -4,
                    }}
                  >
                    <span>
                      {expiresLeft > 0
                        ? `Expires in ${fmtCountdown(expiresLeft)}`
                        : "Code expired — please resend"}
                    </span>
                    <button
                      type="button"
                      className="auth-forgot-btn"
                      disabled={otpBusy || cooldownLeft > 0}
                      onClick={handleSendOtp}
                    >
                      {cooldownLeft > 0
                        ? `Resend in ${cooldownLeft}s`
                        : "Resend OTP"}
                    </button>
                  </div>

                  <button type="submit" className="auth-submit" disabled={otpBusy || expiresLeft <= 0}>
                    <span>{otpBusy ? "Verifying..." : "Verify OTP & Create Account"}</span>
                    <ArrowRight size={17} />
                  </button>

                  <button
                    type="button"
                    className="auth-forgot-btn"
                    style={{ alignSelf: "center" }}
                    disabled={otpBusy}
                    onClick={() => {
                      setOtpSent(false);
                      setOtpCode("");
                      setOtpError("");
                    }}
                  >
                    Edit email or signup details
                  </button>
                </form>
              ) : (
                <form
                  className="auth-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendOtp();
                  }}
                >
                  <div className="auth-field">
                    <label htmlFor="auth-name">Full Name</label>
                    <div className="auth-input-group">
                      <UserRound size={17} />
                      <input
                        id="auth-name"
                        type="text"
                        name="name"
                        placeholder="Enter your full name"
                        value={formData.name}
                        onChange={onChange}
                        disabled={busy}
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="auth-email">Email Address</label>
                    <div className="auth-input-group">
                      <Mail size={17} />
                      <input
                        id="auth-email"
                        type="email"
                        name="email"
                        placeholder="Enter your email"
                        value={formData.email}
                        onChange={onChange}
                        disabled={busy}
                        required
                      />
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="auth-password">Password</label>
                    <div className="auth-input-group">
                      <LockKeyhole size={17} />
                      <input
                        id="auth-password"
                        type={showPassword ? "text" : "password"}
                        name="password"
                        placeholder="Create a password (min 6 chars)"
                        value={formData.password}
                        onChange={onChange}
                        disabled={busy}
                        required
                      />
                      <button
                        type="button"
                        className="password-toggle"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={onTogglePassword}
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>

                  <div className="auth-field">
                    <label htmlFor="auth-confirm-password">Confirm Password</label>
                    <div className="auth-input-group">
                      <LockKeyhole size={17} />
                      <input
                        id="auth-confirm-password"
                        type={showPassword ? "text" : "password"}
                        name="confirmPassword"
                        placeholder="Re-enter your password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        disabled={busy}
                        required
                      />
                    </div>
                  </div>

                  <button type="submit" className="auth-submit" disabled={busy}>
                    <span>{otpBusy ? "Sending OTP..." : "Send OTP"}</span>
                    <ArrowRight size={17} />
                  </button>
                </form>
              )
            ) : (
              <form className="auth-form" onSubmit={onSubmit}>
                <div className="auth-field">
                  <label htmlFor="auth-email">Email Address</label>
                  <div className="auth-input-group">
                    <Mail size={17} />
                    <input
                      id="auth-email"
                      type="email"
                      name="email"
                      placeholder="Enter your email"
                      value={formData.email}
                      onChange={onChange}
                      disabled={busy}
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="auth-password">Password</label>
                  <div className="auth-input-group">
                    <LockKeyhole size={17} />
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      name="password"
                      placeholder="Enter your password"
                      value={formData.password}
                      onChange={onChange}
                      disabled={busy}
                      required
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={onTogglePassword}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <div className="auth-forgot-row">
                  {resetSent ? (
                    <span className="auth-reset-msg">
                      <CheckCircle2 size={14} />
                      {resetMsg}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="auth-forgot-btn"
                      disabled={resetBusy || authLoading}
                      onClick={handleForgotPassword}
                    >
                      {resetBusy ? "Sending reset link..." : "Forgot Password?"}
                    </button>
                  )}
                  {resetErr && (
                    <span
                      className="auth-reset-msg"
                      style={{ color: "#fca5a5", marginTop: 4 }}
                    >
                      <AlertCircle size={14} />
                      {resetErr}
                    </span>
                  )}
                </div>

                <button type="submit" className="auth-submit" disabled={busy}>
                  <span>{authLoading ? "Signing In..." : "Sign In"}</span>
                  <ArrowRight size={17} />
                </button>
              </form>
            )}

            <div className="auth-divider">
              <span>OR CONTINUE WITH</span>
            </div>

            <div className="auth-social-grid">
              <button
                type="button"
                className="auth-social-btn"
                aria-label="Continue with Google"
                title="Continue with Google"
                disabled={busy}
                onClick={() => handleSocialLogin("google")}
              >
                <GoogleIcon />
              </button>
              <button
                type="button"
                className="auth-social-btn"
                aria-label="Continue with GitHub"
                title="Continue with GitHub"
                disabled={busy}
                onClick={() => handleSocialLogin("github")}
              >
                <GitHubIcon />
              </button>
              <button
                type="button"
                className="auth-social-btn"
                aria-label="Continue with LinkedIn"
                title="Continue with LinkedIn"
                disabled={busy}
                onClick={() => handleSocialLogin("linkedin")}
              >
                <LinkedInIcon />
              </button>
            </div>

            <div className="auth-switch">
              {isSignup ? (
                <>
                  Already have an account?{" "}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      resetLocalMessages();
                      onSwitchToLogin();
                    }}
                  >
                    Sign In
                  </button>
                </>
              ) : (
                <>
                  Don&apos;t have an account?{" "}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      resetLocalMessages();
                      onSwitchToSignup();
                    }}
                  >
                    Sign Up
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
