const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

const GEMINI_MODEL =
  process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

// Generate AI Response
async function generateAIResponse(prompt) {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is missing in backend .env file.");
  }

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 60000);

  try {
    const response = await fetch(GEMINI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: "application/json",
          maxOutputTokens: 4096,
        },
      }),
      signal: controller.signal,
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API Error:", data.error?.message);

      throw new Error(
        data.error?.message || "Gemini API request failed."
      );
    }

    const text = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();

    if (!text) {
      throw new Error("Gemini returned an empty response.");
    }

    return JSON.parse(text);
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("AI request timed out. Please try again.");
    }

    if (error instanceof SyntaxError) {
      throw new Error("AI returned an invalid JSON response.");
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

// AI Interview Feedback
async function generateInterviewFeedback({
  role,
  type,
  difficulty,
  responses,
}) {
  if (!Array.isArray(responses) || responses.length === 0) {
    throw new Error("Interview responses are required.");
  }

  const prompt = `
You are an experienced technical interview evaluator.

Evaluate the following interview honestly and fairly.

Role: ${role}
Interview Type: ${type}
Difficulty: ${difficulty}

Candidate Answers:
${JSON.stringify(responses)}

Evaluate every answer based on:
- Relevance
- Technical accuracy
- Clarity
- Completeness

Return ONLY valid JSON in this format:

{
  "overallScore": 75,
  "summary": "Overall interview performance summary",
  "strengths": ["Strength 1", "Strength 2"],
  "weaknesses": ["Weakness 1", "Weakness 2"],
  "suggestions": ["Suggestion 1", "Suggestion 2"],
  "responses": [
    {
      "question": "Original question",
      "answer": "Original answer",
      "score": 75,
      "feedback": "Detailed answer evaluation",
      "strengths": ["Good point"],
      "improvements": ["Area to improve"],
      "improvedAnswer": "A better sample answer"
    }
  ]
}

Rules:
1. Score every answer between 0 and 100.
2. Overall score must reflect the actual answers.
3. Never give random or fake scores.
4. Do not invent information about the candidate.
5. Give constructive and understandable feedback.
6. Return the same number of evaluated responses as submitted.
7. Keep all feedback relevant to the candidate's actual answers.
`;

  const result = await generateAIResponse(prompt);

  if (
    !Number.isFinite(Number(result.overallScore)) ||
    !Array.isArray(result.responses) ||
    result.responses.length !== responses.length
  ) {
    throw new Error("AI returned incomplete interview feedback.");
  }

  result.overallScore = Math.max(
    0,
    Math.min(100, Number(result.overallScore))
  );

  result.responses = result.responses.map((item, index) => ({
    question: responses[index].question,
    answer: responses[index].answer || "",
    score: Math.max(0, Math.min(100, Number(item.score) || 0)),
    feedback: String(item.feedback || ""),
    strengths: Array.isArray(item.strengths) ? item.strengths : [],
    improvements: Array.isArray(item.improvements)
      ? item.improvements
      : [],
    improvedAnswer: String(item.improvedAnswer || ""),
    wordCount: String(responses[index].answer || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean).length,
  }));

  return result;
}

// Generate Resume-Based Interview Questions
async function generateResumeQuestions({
  role,
  type,
  difficulty,
  totalQuestions,
  resumeText,
}) {
  if (!resumeText || !resumeText.trim()) {
    throw new Error("Resume text is required.");
  }

  const questionCount = Math.min(
    Math.max(Number(totalQuestions) || 5, 1),
    20
  );

  const prompt = `
You are an experienced professional interviewer.

Generate personalized interview questions using the candidate's resume.

Target Role: ${role}
Interview Type: ${type}
Difficulty: ${difficulty}
Number of Questions: ${questionCount}

Candidate Resume:
${resumeText.slice(0, 15000)}

Return ONLY valid JSON:

{
  "questions": [
    {
      "question": "Interview question",
      "topic": "Related skill or project",
      "difficulty": "${difficulty}"
    }
  ]
}

Rules:
1. Generate exactly ${questionCount} questions.
2. Questions must be based on the actual resume.
3. Ask about the candidate's real skills and projects.
4. Do not invent projects, qualifications or experience.
5. Keep questions relevant to the target role.
6. Avoid duplicate questions.
7. Return valid JSON only.
`;

  const result = await generateAIResponse(prompt);

  if (
    !Array.isArray(result.questions) ||
    result.questions.length !== questionCount
  ) {
    throw new Error("AI returned an incorrect number of questions.");
  }

  return result.questions.map((item) => ({
    question: String(item.question || ""),
    topic: String(item.topic || ""),
    difficulty: String(item.difficulty || difficulty),
  }));
}

module.exports = {
  generateInterviewFeedback,
  generateResumeQuestions,
};