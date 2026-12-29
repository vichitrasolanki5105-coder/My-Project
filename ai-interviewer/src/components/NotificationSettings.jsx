import { useState, useEffect } from "react";
import { Bell, CheckCircle2, AlertCircle, Mail, Save, RefreshCw } from "lucide-react";
import {
  getNotificationPreferencesApi,
  updateNotificationPreferencesApi,
} from "../utils/api";
import "./NotificationSettings.css";

const DEFAULT_PREFS = {
  emailNotifications: true,
  interviewResultEmails: true,
  learningRoadmapEmails: true,
  performanceReportEmails: true,
};

const TOGGLE_ITEMS = [
  {
    key: "emailNotifications",
    label: "Enable Email Notifications",
    desc: "Master switch for all non-essential emails from InterviewAI. Security emails (password resets) are always delivered when requested.",
    isMaster: true,
  },
  {
    key: "interviewResultEmails",
    label: "Interview Completion Emails",
    desc: "Receive confirmation, completion status, and your overall score after finishing a mock interview.",
  },
  {
    key: "performanceReportEmails",
    label: "Performance Report Emails",
    desc: "Get a detailed summary with MCQ, coding, written/voice scores, and improvement suggestions.",
  },
  {
    key: "learningRoadmapEmails",
    label: "Learning Roadmap Emails",
    desc: "Receive a direct link whenever a new personalized AI learning roadmap is generated for you.",
  },
];

export default function NotificationSettings({ onAuthExpired }) {
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const [smtpConfigured, setSmtpConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    getNotificationPreferencesApi()
      .then((data) => {
        if (!active) return;
        if (data?.preferences) {
          setPrefs({
            ...DEFAULT_PREFS,
            ...data.preferences,
          });
        }
        if (typeof data?.smtpConfigured === "boolean") {
          setSmtpConfigured(data.smtpConfigured);
        }
        setErrorMsg("");
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 401 && onAuthExpired) {
          onAuthExpired();
          return;
        }
        setErrorMsg(err.message || "Failed to load notification settings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [onAuthExpired]);

  const handleToggle = (key) => {
    setSuccessMsg("");
    setErrorMsg("");
    setPrefs((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setSuccessMsg("");
    setErrorMsg("");
    try {
      const res = await updateNotificationPreferencesApi(prefs);
      if (res?.preferences) {
        setPrefs({
          ...DEFAULT_PREFS,
          ...res.preferences,
        });
      }
      if (typeof res?.smtpConfigured === "boolean") {
        setSmtpConfigured(res.smtpConfigured);
      }
      setSuccessMsg(res?.message || "Notification preferences saved successfully.");
    } catch (err) {
      if (err.status === 401 && onAuthExpired) {
        onAuthExpired();
        return;
      }
      setErrorMsg(err.message || "Failed to save notification preferences.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      id="notification-settings"
      className="notif-settings-card"
      aria-label="Email Notification Settings"
    >
      <div className="notif-settings-header">
        <div className="notif-settings-title-wrap">
          <div className="notif-settings-icon" aria-hidden="true">
            <Bell size={20} />
          </div>
          <div>
            <h2>Notification Settings</h2>
            <p>Choose which email updates you want to receive from InterviewAI.</p>
          </div>
        </div>

        <span
          className={`notif-smtp-badge ${smtpConfigured ? "is-ready" : "is-pending"}`}
        >
          <Mail size={13} />
          <span>{smtpConfigured ? "SMTP Ready" : "SMTP Not Configured"}</span>
        </span>
      </div>

      {!smtpConfigured && !loading && (
        <div className="notif-banner notif-banner-warn" role="status">
          <AlertCircle size={15} />
          <span>
            Email delivery is currently paused because SMTP credentials are not configured on the server. Your preferences will still be saved.
          </span>
        </div>
      )}

      {successMsg && (
        <div className="notif-banner notif-banner-success" role="status">
          <CheckCircle2 size={15} />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="notif-banner notif-banner-error" role="alert">
          <AlertCircle size={15} />
          <span>{errorMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="notif-loading">
          <RefreshCw size={16} className="notif-spin" />
          <span>Loading your preferences...</span>
        </div>
      ) : (
        <>
          <div className="notif-toggle-list">
            {TOGGLE_ITEMS.map((item) => {
              const disabledByMaster = !item.isMaster && !prefs.emailNotifications;
              const checked = Boolean(prefs[item.key]);
              return (
                <label
                  key={item.key}
                  className={`notif-toggle-row ${item.isMaster ? "is-master" : ""} ${
                    disabledByMaster ? "is-dimmed" : ""
                  }`}
                >
                  <div className="notif-toggle-text">
                    <strong>{item.label}</strong>
                    <span>{item.desc}</span>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={item.label}
                    disabled={saving || disabledByMaster}
                    className={`notif-switch ${checked ? "is-on" : ""}`}
                    onClick={() => handleToggle(item.key)}
                  >
                    <span className="notif-switch-thumb" />
                  </button>
                </label>
              );
            })}
          </div>

          <div className="notif-settings-actions">
            <button
              type="button"
              className="notif-save-btn"
              disabled={saving}
              onClick={handleSave}
            >
              <Save size={15} />
              <span>{saving ? "Saving..." : "Save Preferences"}</span>
            </button>
          </div>
        </>
      )}
    </section>
  );
}
