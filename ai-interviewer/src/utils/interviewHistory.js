import {
  getInterviewsApi,
  getDashboardApi,
  saveInterviewApi,
  deleteInterviewApi,
  getAuthToken,
} from "./api.js";

const LEGACY_HISTORY_KEY = "interviewAI_history";

/**
 * Fetches the logged-in user's interview history from MongoDB.
 */
export const getInterviewHistory = async () => {
  if (!getAuthToken()) return [];
  const data = await getInterviewsApi();
  return Array.isArray(data?.interviews) ? data.interviews : [];
};

/**
 * Fetches user info, aggregated stats, and interview history from MongoDB.
 */
export const getDashboardHistory = async () => {
  if (!getAuthToken()) {
    return { user: null, stats: null, interviews: [] };
  }
  return getDashboardApi();
};

/**
 * Saves a completed interview session (and AI feedback if available) to MongoDB.
 */
export const saveInterviewHistory = async (interview) => {
  const payload = {
    date: new Date().toISOString(),
    ...interview,
  };
  const data = await saveInterviewApi(payload);
  if (!data?.interview) return null;

  return {
    ...data.interview,
    aiFeedbackAvailable: data.aiFeedbackAvailable !== false,
    aiFeedbackError: data.aiFeedbackError || "",
  };
};

/**
 * Deletes a user-owned interview history record from MongoDB.
 */
export const deleteInterviewHistory = async (id) => {
  return deleteInterviewApi(id);
};

/**
 * Clears any legacy browser-cached history without removing MongoDB records.
 */
export const clearInterviewHistory = () => {
  try {
    localStorage.removeItem(LEGACY_HISTORY_KEY);
  } catch {
    // Ignore storage errors
  }
};
