const path = require("path");
require("dotenv").config({
  path: path.join(__dirname, "..", ".env"),
  override: true,
  quiet: true,
});

const {
  hasValidGeminiKey,
  generateInterviewFeedback,
  generateResumeQuestions,
  buildGeminiHttpError,
} = require("../services/aiService");

async function runGeminiVerification() {
  const secretKey = String(process.env.GEMINI_API_KEY || "").trim();
  console.log("1. Env check -> hasValidGeminiKey:", hasValidGeminiKey());
  console.log("2. Configured GEMINI_MODEL:", process.env.GEMINI_MODEL || "(default)");

  // Verify HTTP error mapping without exposing API keys
  const err400 = buildGeminiHttpError(
    400,
    { error: { message: "API key not valid", details: [{ reason: "API_KEY_INVALID" }] } },
    process.env.GEMINI_MODEL || "gemini-3.1-flash-lite"
  );
  const err429 = buildGeminiHttpError(
    429,
    { error: { status: "RESOURCE_EXHAUSTED", message: "Quota exceeded" } },
    process.env.GEMINI_MODEL || "gemini-3.1-flash-lite"
  );
  const err404 = buildGeminiHttpError(
    404,
    { error: { status: "NOT_FOUND", message: "Model not found" } },
    "unsupported-model"
  );
  console.log("3. Error mapping check ->", {
    invalidKey: err400.message,
    quota: err429.message,
    model404: err404.message,
  });

  if (!hasValidGeminiKey()) {
    console.error(
      "Gemini test FAILED: GEMINI_API_KEY is missing or placeholder in backend/.env."
    );
    process.exit(1);
  }

  console.log("\n4. Testing AI Interview Feedback (generateInterviewFeedback)...");
  const feedback = await generateInterviewFeedback({
    role: "Backend Developer",
    type: "Technical",
    difficulty: "Medium",
    responses: [
      {
        question: "What is the difference between authentication and authorization?",
        answer:
          "Authentication verifies who a user is, such as via passwords or JWT tokens, while authorization verifies what resources or actions that authenticated user is allowed to access.",
      },
    ],
  });
  console.log("   Feedback overallScore:", feedback.overallScore);
  console.log("   Feedback responses evaluated:", feedback.responses.length);
  console.log("   Feedback sample score:", feedback.responses[0]?.score);
  console.log(
    "   Feedback has improvedAnswer:",
    Boolean(feedback.responses[0]?.improvedAnswer)
  );

  console.log("\n5. Testing Resume-Personalized Questions (generateResumeQuestions)...");
  const questions = await generateResumeQuestions({
    role: "Full Stack Developer",
    type: "Technical",
    difficulty: "Medium",
    totalQuestions: 3,
    resumeText:
      "Skills: Node.js, Express, React, MongoDB, JWT. Projects: Built InterviewAI mock interview platform with REST APIs, PDF resume parsing, and user authentication.",
  });
  console.log("   Resume questions count:", questions.length);
  console.log(
    "   Resume question topics:",
    questions.map((q) => q.topic)
  );

  const serialized = JSON.stringify({ feedback, questions });
  if (secretKey && serialized.includes(secretKey)) {
    throw new Error("Security check failed: GEMINI_API_KEY appeared in AI output.");
  }

  console.log("\nALL GEMINI TESTS PASSED!");
  process.exit(0);
}

runGeminiVerification().catch((err) => {
  console.error("Gemini verification FAILED:", err.message);
  process.exit(1);
});
