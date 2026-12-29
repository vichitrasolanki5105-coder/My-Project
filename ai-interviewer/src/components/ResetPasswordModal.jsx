import { useState } from "react";
import { LockKeyhole, Eye, EyeOff, X, CheckCircle2, AlertCircle, ArrowRight } from "lucide-react";
import { resetPasswordApi } from "../utils/api";

export default function ResetPasswordModal({ token, onClose, onSuccess }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await resetPasswordApi({ token, password });
      setSuccess(res?.message || "Password reset successfully.");
      setTimeout(() => {
        if (onSuccess) onSuccess();
      }, 1500);
    } catch (err) {
      setError(err.message || "Failed to reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="auth-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-password-title"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        className="auth-modal"
        style={{ maxWidth: 440, padding: "28px 30px" }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="auth-close"
          aria-label="Close reset password modal"
          disabled={loading}
          onClick={onClose}
        >
          <X size={18} />
        </button>

        <div className="auth-header">
          <h2 id="reset-password-title">Set a New Password</h2>
          <p className="auth-subtitle">
            Enter a new password for your InterviewAI account.
          </p>
        </div>

        {error && (
          <div className="auth-error-banner" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {success && (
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
            <span>{success}</span>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="new-reset-password">New Password</label>
            <div className="auth-input-group">
              <LockKeyhole size={17} />
              <input
                id="new-reset-password"
                type={showPassword ? "text" : "password"}
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading || Boolean(success)}
                required
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <div className="auth-field">
            <label htmlFor="confirm-reset-password">Confirm New Password</label>
            <div className="auth-input-group">
              <LockKeyhole size={17} />
              <input
                id="confirm-reset-password"
                type={showPassword ? "text" : "password"}
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={loading || Boolean(success)}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            className="auth-submit"
            disabled={loading || Boolean(success)}
          >
            <span>{loading ? "Resetting..." : "Update Password"}</span>
            <ArrowRight size={17} />
          </button>
        </form>
      </div>
    </div>
  );
}
