const HISTORY_KEY = "interviewAI_history";

export const getInterviewHistory = () => {
  try {
    const history = localStorage.getItem(HISTORY_KEY);
    return history ? JSON.parse(history) : [];
  } catch (error) {
    console.error("Error loading interview history:", error);
    return [];
  }
};

export const saveInterviewHistory = (interview) => {
  try {
    const history = getInterviewHistory();

    const newInterview = {
      id: Date.now(),
      date: new Date().toLocaleString(),
      ...interview,
    };

    const updatedHistory = [newInterview, ...history];

    localStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(updatedHistory)
    );

    return newInterview;
  } catch (error) {
    console.error("Error saving interview history:", error);
    return null;
  }
};

export const clearInterviewHistory = () => {
  localStorage.removeItem(HISTORY_KEY);
};