export const MIN_QUESTION_TIME_SECONDS = 30;
export const MAX_QUESTION_TIME_SECONDS = 600;
export const DEFAULT_QUESTION_TIME_SECONDS = 120;
export const WARNING_THRESHOLD_SECONDS = 30;

export function clampQuestionTimeLimit(seconds) {
  const parsed = Number(seconds);
  if (!Number.isFinite(parsed)) return DEFAULT_QUESTION_TIME_SECONDS;
  return Math.min(
    Math.max(Math.round(parsed), MIN_QUESTION_TIME_SECONDS),
    MAX_QUESTION_TIME_SECONDS
  );
}

export function formatCountdown(seconds) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatDurationLabel(seconds) {
  const safe = Math.max(0, Math.round(Number(seconds) || 0));
  if (safe < 60) {
    return `${safe}s`;
  }
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins}m ${secs}s`;
  }
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function getTimerPhase(remainingSeconds, { isPaused = false } = {}) {
  const remaining = Math.max(0, Math.floor(Number(remainingSeconds) || 0));
  if (remaining <= 0) return "expired";
  if (isPaused) return "paused";
  if (remaining <= WARNING_THRESHOLD_SECONDS) return "warning";
  return "normal";
}
