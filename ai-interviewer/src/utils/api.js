const rawApiUrl = String(import.meta.env.VITE_API_URL || "").trim();
const isLocalhostUrl = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(
  rawApiUrl
);

const API_BASE_URL = (
  import.meta.env.PROD
    ? !rawApiUrl || isLocalhostUrl
      ? "/api"
      : rawApiUrl
    : rawApiUrl || "http://localhost:5000/api"
).replace(/\/$/, "");

const TOKEN_KEY = "interviewAI_token";
const USER_KEY = "interviewAI_user";

export function getAuthToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser() {
  try {
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(token, user) {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token);
    if (user) sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearAuthSession() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    sessionStorage.removeItem("interviewAI_view");
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

async function apiRequest(endpoint, { method = "GET", body, auth = true } = {}) {
  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;
  const headers = {};

  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  if (auth) {
    const token = getAuthToken();
    if (!token) {
      const err = new Error("Not authenticated. Please sign in.");
      err.status = 401;
      throw err;
    }
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers,
      body:
        body === undefined
          ? undefined
          : isFormData
          ? body
          : JSON.stringify(body),
    });
  } catch {
    const err = new Error(
      "Unable to reach the server. Please make sure the backend is running."
    );
    err.status = 0;
    throw err;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const fallbackMessage =
      response.status === 413
        ? "Uploaded file is too large for the server limit (max ~4.5 MB on Vercel)."
        : `Request failed (${response.status})`;
    const err = new Error(data.message || fallbackMessage);
    err.status = response.status;
    throw err;
  }

  return data;
}

export function signupApi({ name, email, password }) {
  return apiRequest("/auth/signup", {
    method: "POST",
    body: { name, email, password },
    auth: false,
  });
}

export function sendSignupOtpApi({ name, email, password, confirmPassword }) {
  return apiRequest("/auth/send-otp", {
    method: "POST",
    body: { name, email, password, confirmPassword },
    auth: false,
  });
}

export function verifySignupOtpApi({ email, otp }) {
  return apiRequest("/auth/verify-otp", {
    method: "POST",
    body: { email, otp },
    auth: false,
  });
}

export function getOAuthProvidersApi() {
  return apiRequest("/auth/oauth/providers", {
    method: "GET",
    auth: false,
  });
}

export function getOAuthStartUrl(provider) {
  return `${API_BASE_URL}/auth/oauth/${encodeURIComponent(provider)}`;
}

export function loginApi({ email, password }) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: { email, password },
    auth: false,
  });
}

export function getMeApi() {
  return apiRequest("/auth/me", { method: "GET", auth: true });
}

export function setupInterviewApi({
  role,
  type,
  difficulty,
  questions,
  interviewMode = "text",
  questionTimeLimitSeconds = 120,
}) {
  return apiRequest("/interviews/setup", {
    method: "POST",
    body: {
      role,
      type,
      difficulty,
      questions,
      interviewMode,
      questionTimeLimitSeconds,
    },
    auth: true,
  });
}

export function saveInterviewApi(payload) {
  return apiRequest("/interviews", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function getDashboardApi() {
  return apiRequest("/interviews/dashboard", { method: "GET", auth: true });
}

export function getInterviewsApi() {
  return apiRequest("/interviews", { method: "GET", auth: true });
}

export function getInterviewByIdApi(id) {
  return apiRequest(`/interviews/${id}`, { method: "GET", auth: true });
}

export function deleteInterviewApi(id) {
  return apiRequest(`/interviews/${id}`, { method: "DELETE", auth: true });
}

export function uploadResumeApi(file) {
  const formData = new FormData();
  formData.append("resume", file);
  return apiRequest("/resume/upload", {
    method: "POST",
    body: formData,
    auth: true,
  });
}

export function getResumeApi() {
  return apiRequest("/resume", { method: "GET", auth: true });
}

export function deleteResumeApi() {
  return apiRequest("/resume", { method: "DELETE", auth: true });
}

export function generateResumeQuestionsApi({
  role,
  type,
  difficulty,
  totalQuestions,
  resumeId,
  uploadId,
}) {
  return apiRequest("/resume/questions", {
    method: "POST",
    body: { role, type, difficulty, totalQuestions, resumeId, uploadId },
    auth: true,
  });
}

export function setupCodingInterviewApi({
  role,
  difficulty,
  language,
  questions,
  questionTimeLimitSeconds = 300,
  useResume = true,
  resumeId,
  uploadId,
}) {
  return apiRequest("/coding/setup", {
    method: "POST",
    body: {
      role,
      difficulty,
      language,
      questions,
      questionTimeLimitSeconds,
      useResume,
      resumeId,
      uploadId,
    },
    auth: true,
  });
}

export function startCodingQuestionApi({
  codingSessionId,
  questionIndex,
  questionId,
}) {
  return apiRequest("/coding/question-start", {
    method: "POST",
    body: { codingSessionId, questionIndex, questionId },
    auth: true,
  });
}

export function runCodingTestCasesApi({
  codingSessionId,
  questionIndex,
  questionId,
  language,
  code,
  customInput,
}) {
  return apiRequest("/coding/run", {
    method: "POST",
    body: {
      codingSessionId,
      questionIndex,
      questionId,
      language,
      code,
      customInput,
    },
    auth: true,
  });
}

export function submitCodingSolutionApi({
  codingSessionId,
  questionIndex,
  questionId,
  language,
  code,
  autoSubmitted = false,
  timeTakenSeconds = 0,
}) {
  return apiRequest("/coding/submit", {
    method: "POST",
    body: {
      codingSessionId,
      questionIndex,
      questionId,
      language,
      code,
      autoSubmitted,
      timeTakenSeconds,
    },
    auth: true,
  });
}

export function getActiveCodingSessionApi() {
  return apiRequest("/coding/session/active", {
    method: "GET",
    auth: true,
  });
}

export function getCodingSessionByIdApi(sessionId) {
  return apiRequest(`/coding/session/${encodeURIComponent(sessionId)}`, {
    method: "GET",
    auth: true,
  });
}

export function exitCodingSessionApi(sessionId) {
  return apiRequest(
    `/coding/session/${encodeURIComponent(sessionId)}/exit`,
    {
      method: "POST",
      auth: true,
    }
  );
}

// ===== 3-Stage Assessment APIs =====
export function setupAssessmentApi(payload) {
  return apiRequest("/assessment/setup", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function getActiveAssessmentApi() {
  return apiRequest("/assessment/active", {
    method: "GET",
    auth: true,
  });
}

export function getAssessmentByIdApi(assessmentId) {
  return apiRequest(`/assessment/${encodeURIComponent(assessmentId)}`, {
    method: "GET",
    auth: true,
  });
}

export function exitAssessmentApi(assessmentId) {
  return apiRequest(`/assessment/${encodeURIComponent(assessmentId)}/exit`, {
    method: "POST",
    auth: true,
  });
}

export function saveMcqDraftApi(assessmentId, answers) {
  return apiRequest(
    `/assessment/${encodeURIComponent(assessmentId)}/mcq/draft`,
    {
      method: "POST",
      body: { answers },
      auth: true,
    }
  );
}

export function submitMcqStageApi(assessmentId, answers) {
  return apiRequest(
    `/assessment/${encodeURIComponent(assessmentId)}/mcq/submit`,
    {
      method: "POST",
      body: { answers },
      auth: true,
    }
  );
}

export function completeCodingStageApi(assessmentId) {
  return apiRequest(
    `/assessment/${encodeURIComponent(assessmentId)}/coding/complete-stage`,
    {
      method: "POST",
      auth: true,
    }
  );
}

export function saveMcqQuestionStateApi(assessmentId, payload) {
  return apiRequest(
    `/assessment/${encodeURIComponent(assessmentId)}/mcq/question-state`,
    {
      method: "POST",
      body: payload,
      auth: true,
    }
  );
}

export function startVoiceWrittenQuestionApi(assessmentId, questionIndex) {
  return apiRequest(
    `/assessment/${encodeURIComponent(assessmentId)}/voice-written/question-start`,
    {
      method: "POST",
      body: { questionIndex },
      auth: true,
    }
  );
}

export function saveCodingDraftApi({
  codingSessionId,
  questionIndex,
  code,
  language,
}) {
  return apiRequest("/coding/save-draft", {
    method: "POST",
    body: { codingSessionId, questionIndex, code, language },
    auth: true,
  });
}

export function submitVoiceWrittenAnswerApi(
  assessmentId,
  { questionIndex, answer, answerMethod, autoSubmitted = false }
) {
  return apiRequest(
    `/assessment/${encodeURIComponent(assessmentId)}/voice-written/answer`,
    {
      method: "POST",
      body: { questionIndex, answer, answerMethod, autoSubmitted },
      auth: true,
    }
  );
}

export function finishAssessmentApi(assessmentId) {
  return apiRequest(
    `/assessment/${encodeURIComponent(assessmentId)}/voice-written/finish`,
    {
      method: "POST",
      auth: true,
    }
  );
}

// ===== Practice Mode APIs =====
export function getPracticeTopicsApi() {
  return apiRequest("/practice/topics", { method: "GET", auth: true });
}

export function getPracticeCodingProblemsApi({ topic, difficulty } = {}) {
  const params = new URLSearchParams();
  if (topic) params.set("topic", topic);
  if (difficulty) params.set("difficulty", difficulty);
  const qs = params.toString();
  return apiRequest(`/practice/coding/problems${qs ? `?${qs}` : ""}`, {
    method: "GET",
    auth: true,
  });
}

export function startPracticeMcqApi(payload) {
  return apiRequest("/practice/mcq/start", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function savePracticeMcqDraftApi(sessionId, answers) {
  return apiRequest(`/practice/mcq/${encodeURIComponent(sessionId)}/draft`, {
    method: "POST",
    body: { answers },
    auth: true,
  });
}

export function submitPracticeMcqApi(sessionId, { answers, timeTakenSeconds }) {
  return apiRequest(`/practice/mcq/${encodeURIComponent(sessionId)}/submit`, {
    method: "POST",
    body: { answers, timeTakenSeconds },
    auth: true,
  });
}

export function startPracticeCodingApi(payload) {
  return apiRequest("/practice/coding/start", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function runPracticeCodingApi(sessionId, payload) {
  return apiRequest(`/practice/coding/${encodeURIComponent(sessionId)}/run`, {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function submitPracticeCodingApi(sessionId, payload) {
  return apiRequest(`/practice/coding/${encodeURIComponent(sessionId)}/submit`, {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function getPracticeRecommendationsApi() {
  return apiRequest("/practice/personalized/recommendations", {
    method: "POST",
    auth: true,
  });
}

export function getPracticeHistoryApi(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v && v !== "all") params.set(k, String(v));
  });
  const qs = params.toString();
  return apiRequest(`/practice/history${qs ? `?${qs}` : ""}`, {
    method: "GET",
    auth: true,
  });
}

export function getPracticeSessionApi(sessionId) {
  return apiRequest(`/practice/session/${encodeURIComponent(sessionId)}`, {
    method: "GET",
    auth: true,
  });
}

export function getPracticeProgressApi() {
  return apiRequest("/practice/progress", { method: "GET", auth: true });
}

// ===== Leaderboard APIs =====
export function getLeaderboardApi(category = "global") {
  return apiRequest(
    `/leaderboard?category=${encodeURIComponent(category)}`,
    { method: "GET", auth: true }
  );
}

export function getMyRankingApi() {
  return apiRequest("/leaderboard/me", { method: "GET", auth: true });
}

// ===== Personalized Learning Roadmap APIs =====
export function getRoadmapApi() {
  return apiRequest("/roadmap", { method: "GET", auth: true });
}

export function generateRoadmapApi(targetRole = "") {
  return apiRequest("/roadmap/generate", {
    method: "POST",
    body: targetRole ? { targetRole } : {},
    auth: true,
  });
}

export function updateRoadmapTopicApi(topicId, payload) {
  return apiRequest(`/roadmap/topics/${encodeURIComponent(topicId)}`, {
    method: "PATCH",
    body: payload,
    auth: true,
  });
}

export function continueRoadmapLessonApi() {
  return apiRequest("/roadmap/continue", {
    method: "GET",
    auth: true,
  });
}

export function getRoadmapLessonApi(topicId, refresh = false) {
  const qs = refresh ? "?refresh=true" : "";
  return apiRequest(`/roadmap/topics/${encodeURIComponent(topicId)}/lesson${qs}`, {
    method: "GET",
    auth: true,
  });
}

// ===== Password Reset APIs =====
export function forgotPasswordApi(email) {
  return apiRequest("/auth/forgot-password", {
    method: "POST",
    body: { email },
    auth: false,
  });
}

export function resetPasswordApi({ token, password }) {
  return apiRequest("/auth/reset-password", {
    method: "POST",
    body: { token, password },
    auth: false,
  });
}

// ===== Email Notification Settings APIs =====
export function getNotificationPreferencesApi() {
  return apiRequest("/notifications/preferences", {
    method: "GET",
    auth: true,
  });
}

export function updateNotificationPreferencesApi(preferences) {
  return apiRequest("/notifications/preferences", {
    method: "PUT",
    body: preferences,
    auth: true,
  });
}

// ===== Feedback API =====
export function submitFeedbackApi(payload) {
  return apiRequest("/feedback", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

// ===== Admin Panel APIs (require admin role server-side) =====
export function getAdminOverviewApi() {
  return apiRequest("/admin/overview", { method: "GET", auth: true });
}

export function getAdminUsersApi({ page = 1, limit = 10, search = "" } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search) params.set("search", search);
  return apiRequest(`/admin/users?${params.toString()}`, { method: "GET", auth: true });
}

export function getAdminUserDetailApi(userId) {
  return apiRequest(`/admin/users/${encodeURIComponent(userId)}`, {
    method: "GET",
    auth: true,
  });
}

export function setAdminUserStatusApi(userId, isActive) {
  return apiRequest(`/admin/users/${encodeURIComponent(userId)}/status`, {
    method: "PATCH",
    body: { isActive },
    auth: true,
  });
}

export function deleteAdminUserApi(userId) {
  return apiRequest(`/admin/users/${encodeURIComponent(userId)}`, {
    method: "DELETE",
    auth: true,
  });
}

export function getAdminQuestionsApi({
  page = 1,
  limit = 12,
  questionType = "",
  category = "",
  difficulty = "",
  search = "",
} = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (questionType) params.set("questionType", questionType);
  if (category) params.set("category", category);
  if (difficulty) params.set("difficulty", difficulty);
  if (search) params.set("search", search);
  return apiRequest(`/admin/questions?${params.toString()}`, {
    method: "GET",
    auth: true,
  });
}

export function createAdminQuestionApi(payload) {
  return apiRequest("/admin/questions", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function updateAdminQuestionApi(id, payload) {
  return apiRequest(`/admin/questions/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: payload,
    auth: true,
  });
}

export function deleteAdminQuestionApi(id) {
  return apiRequest(`/admin/questions/${encodeURIComponent(id)}`, {
    method: "DELETE",
    auth: true,
  });
}

export function getAdminInterviewsApi({
  page = 1,
  limit = 12,
  mode = "",
  fromDate = "",
  toDate = "",
  search = "",
} = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (mode) params.set("mode", mode);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  if (search) params.set("search", search);
  return apiRequest(`/admin/interviews?${params.toString()}`, {
    method: "GET",
    auth: true,
  });
}

export function getAdminInterviewDetailApi(id) {
  return apiRequest(`/admin/interviews/${encodeURIComponent(id)}`, {
    method: "GET",
    auth: true,
  });
}

export function getAdminRoadmapsApi() {
  return apiRequest("/admin/roadmaps", { method: "GET", auth: true });
}

export function getAdminFeedbackApi({
  page = 1,
  limit = 12,
  status = "",
  search = "",
} = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) params.set("status", status);
  if (search) params.set("search", search);
  return apiRequest(`/admin/feedback?${params.toString()}`, {
    method: "GET",
    auth: true,
  });
}

export function reviewAdminFeedbackApi(id) {
  return apiRequest(`/admin/feedback/${encodeURIComponent(id)}/review`, {
    method: "PATCH",
    auth: true,
  });
}

export function getAdminAuditLogsApi({ page = 1, limit = 20 } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  return apiRequest(`/admin/audit-logs?${params.toString()}`, {
    method: "GET",
    auth: true,
  });
}

export function getAdminGrowthAnalyticsApi(range = "30d") {
  return apiRequest(`/admin/analytics/growth?range=${encodeURIComponent(range)}`, {
    method: "GET",
    auth: true,
  });
}

export function getAdminRecentActivityApi({
  page = 1,
  limit = 12,
  search = "",
  type = "",
  fromDate = "",
  toDate = "",
} = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search) params.set("search", search);
  if (type) params.set("type", type);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  return apiRequest(`/admin/analytics/activity?${params.toString()}`, {
    method: "GET",
    auth: true,
  });
}
