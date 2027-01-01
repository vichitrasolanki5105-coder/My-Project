import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

function formatReportDate(rawDate) {
  if (!rawDate) return "N/A";
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return String(rawDate);
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function safeFileSlug(text) {
  return String(text || "interview")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/**
 * Normalizes real saved MongoDB interview data into report metrics without inventing fake numbers.
 */
export function buildInterviewReportSummary(interview) {
  const sr = interview?.stageReport || null;
  const responses = Array.isArray(interview?.responses) ? interview.responses : [];
  const overallScore = Number.isFinite(Number(interview?.score))
    ? Math.round(Number(interview.score))
    : 0;

  const mcqScore =
    sr?.mcq && Number.isFinite(Number(sr.mcq.score))
      ? Math.round(Number(sr.mcq.score))
      : null;

  const codingScore =
    sr?.coding && Number.isFinite(Number(sr.coding.score))
      ? Math.round(Number(sr.coding.score))
      : interview?.interviewMode === "coding"
      ? overallScore
      : null;

  const writtenVoiceScore =
    sr?.voiceWritten && Number.isFinite(Number(sr.voiceWritten.score))
      ? Math.round(Number(sr.voiceWritten.score))
      : interview?.interviewMode === "text" || interview?.interviewMode === "voice"
      ? overallScore
      : null;

  const totalQuestions =
    sr?.overall?.totalQuestions ??
    interview?.totalQuestions ??
    responses.length;

  const attemptedQuestions =
    sr?.overall?.attemptedQuestions ??
    responses.filter((r) => String(r?.answer || r?.submittedCode || "").trim().length > 0).length;

  const correctAnswers =
    sr?.mcq?.correctCount ??
    sr?.overall?.correctAnswers ??
    responses.filter((r) => Number(r?.score) >= 60).length;

  const incorrectAnswers =
    sr?.mcq?.incorrectCount ??
    sr?.overall?.incorrectAnswers ??
    Math.max(0, attemptedQuestions - correctAnswers);

  const unansweredQuestions =
    sr?.overall?.unansweredQuestions ??
    Math.max(0, totalQuestions - attemptedQuestions);

  const ai = interview?.aiFeedback || {};
  const strengths = Array.from(
    new Set([
      ...(Array.isArray(sr?.overall?.strengths) ? sr.overall.strengths : []),
      ...(Array.isArray(ai?.strengths) ? ai.strengths : []),
    ])
  ).filter(Boolean);

  const weaknesses = Array.from(
    new Set([
      ...(Array.isArray(sr?.overall?.weaknesses) ? sr.overall.weaknesses : []),
      ...(Array.isArray(ai?.weaknesses) ? ai.weaknesses : []),
    ])
  ).filter(Boolean);

  const suggestions = Array.from(
    new Set([
      ...(Array.isArray(sr?.overall?.suggestions) ? sr.overall.suggestions : []),
      ...(Array.isArray(ai?.suggestions) ? ai.suggestions : []),
    ])
  ).filter(Boolean);

  const summary =
    sr?.overall?.overallSummary ||
    ai?.summary ||
    "Completed interview recorded in your InterviewAI history.";

  const communicationFeedback =
    sr?.voiceWritten?.communicationFeedback ||
    (writtenVoiceScore !== null
      ? `Communication & written clarity scored ${writtenVoiceScore}/100.`
      : "No communication section recorded for this session.");

  const problemSolvingFeedback =
    sr?.voiceWritten?.technicalFeedback ||
    (codingScore !== null
      ? `Problem-solving & coding execution scored ${codingScore}/100.`
      : "Review technical explanations and edge cases to sharpen problem-solving depth.");

  const improvementAreas = Array.from(
    new Set([
      ...weaknesses,
      ...(Array.isArray(sr?.overall?.improvementPlan?.studyTopics)
        ? sr.overall.improvementPlan.studyTopics.map((t) => `Study: ${t}`)
        : []),
      ...(Array.isArray(sr?.overall?.improvementPlan?.codingConcepts)
        ? sr.overall.improvementPlan.codingConcepts.map((c) => `Practice Coding: ${c}`)
        : []),
    ])
  ).filter(Boolean);

  return {
    overallScore,
    mcqScore,
    codingScore,
    writtenVoiceScore,
    totalQuestions,
    attemptedQuestions,
    correctAnswers,
    incorrectAnswers,
    unansweredQuestions,
    status: sr?.overall?.status || "COMPLETED",
    performance: interview?.performance || (overallScore >= 80 ? "Excellent" : overallScore >= 60 ? "Good" : overallScore >= 40 ? "Average" : "Keep Practicing"),
    summary,
    strengths,
    weaknesses,
    communicationFeedback,
    problemSolvingFeedback,
    improvementAreas,
    recommendations: suggestions,
  };
}

/**
 * Generates and triggers download of a branded PDF Interview Report in the browser.
 * Fully compatible with Vercel serverless hosting (no server Chromium/Puppeteer required).
 */
export function downloadInterviewReportPdf({ interview, userName = "Candidate" }) {
  if (!interview) {
    throw new Error("Interview report data is missing.");
  }

  const metrics = buildInterviewReportSummary(interview);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;

  // Branded Header Banner
  doc.setFillColor(18, 13, 38);
  doc.rect(0, 0, pageWidth, 40, "F");
  doc.setFillColor(124, 58, 237);
  doc.rect(0, 38, pageWidth, 2, "F");

  doc.setTextColor(196, 181, 253);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("INTERVIEWAI • OFFICIAL PERFORMANCE REPORT", margin, 14);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text(`${interview.role || "Mock Interview"} Report`, margin, 25);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Candidate: ${userName}   |   Date: ${formatReportDate(interview.date)}   |   Type: ${interview.type || interview.interviewMode || "Interview"}`,
    margin,
    33
  );

  // Overall Score Highlight Box
  let y = 50;
  doc.setFillColor(245, 243, 255);
  doc.setDrawColor(139, 92, 246);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 24, 3, 3, "FD");

  doc.setTextColor(76, 29, 149);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("OVERALL INTERVIEW SCORE", margin + 6, y + 9);

  doc.setFontSize(19);
  doc.setTextColor(17, 24, 39);
  doc.text(`${metrics.overallScore} / 100`, margin + 6, y + 19);

  doc.setFontSize(11);
  doc.setTextColor(109, 40, 217);
  doc.text(
    `Rating: ${metrics.performance}   •   Status: ${metrics.status}   •   Difficulty: ${interview.difficulty || "Medium"}`,
    pageWidth - margin - 6,
    y + 14,
    { align: "right" }
  );

  // Section-wise Scores Table
  y += 32;
  const scoreRows = [
    ["Overall Score", `${metrics.overallScore}/100`],
    ["MCQ Section Score", metrics.mcqScore !== null ? `${metrics.mcqScore}/100` : "Not Attempted"],
    ["Coding Section Score", metrics.codingScore !== null ? `${metrics.codingScore}/100` : "Not Attempted"],
    ["Written / Voice Score", metrics.writtenVoiceScore !== null ? `${metrics.writtenVoiceScore}/100` : "Not Attempted"],
    ["Total Questions", String(metrics.totalQuestions)],
    ["Questions Attempted", String(metrics.attemptedQuestions)],
    ["Correct Answers", String(metrics.correctAnswers)],
    ["Incorrect Answers", String(metrics.incorrectAnswers)],
  ];

  autoTable(doc, {
    startY: y,
    head: [["Metric", "Result"]],
    body: scoreRows,
    margin: { left: margin, right: margin },
    headStyles: { fillColor: [91, 33, 182], textColor: 255, fontSize: 10 },
    bodyStyles: { fontSize: 9.5, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  y = doc.lastAutoTable.finalY + 10;

  // Helper to add wrapped text section safely across page breaks
  const addSection = (title, bodyLines) => {
    if (y > 260) {
      doc.addPage();
      y = 20;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(76, 29, 149);
    doc.text(title, margin, y);
    y += 5;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    const wrapped = doc.splitTextToSize(bodyLines, pageWidth - margin * 2);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 4.7 + 6;
  };

  addSection("Performance Summary", metrics.summary);
  addSection(
    "Technical Strengths",
    metrics.strengths.length > 0
      ? metrics.strengths.map((s) => `• ${s}`).join("\n")
      : "• No specific strengths recorded for this session."
  );
  addSection(
    "Weak Areas & Needs Improvement",
    metrics.improvementAreas.length > 0
      ? metrics.improvementAreas.map((w) => `• ${w}`).join("\n")
      : "• No major weak areas flagged."
  );
  addSection("Communication Feedback", metrics.communicationFeedback);
  addSection("Problem-Solving Feedback", metrics.problemSolvingFeedback);
  addSection(
    "Personalized Recommendations",
    metrics.recommendations.length > 0
      ? metrics.recommendations.map((r) => `• ${r}`).join("\n")
      : "• Continue practicing timed mock interviews to strengthen consistency."
  );

  // Question-by-question table if available
  const responses = Array.isArray(interview.responses) ? interview.responses : [];
  if (responses.length > 0) {
    autoTable(doc, {
      startY: y > 235 ? undefined : y,
      head: [["#", "Question / Title", "Score", "Feedback"]],
      body: responses.slice(0, 30).map((r, i) => [
        String(i + 1),
        String(r.questionTitle || r.question || `Question ${i + 1}`).slice(0, 80),
        `${Math.round(Number(r.score) || 0)}/100`,
        String(r.feedback || "—").slice(0, 120),
      ]),
      margin: { left: margin, right: margin },
      headStyles: { fillColor: [30, 27, 75], textColor: 255, fontSize: 9 },
      bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59] },
      columnStyles: {
        0: { cellWidth: 10 },
        2: { cellWidth: 20 },
      },
    });
  }

  // Page footer numbering
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Generated by InterviewAI  •  Confidential Candidate Report  •  Page ${i} of ${pageCount}`,
      pageWidth / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: "center" }
    );
  }

  const fileName = `interviewai-report-${safeFileSlug(interview.role)}-${safeFileSlug(
    interview.id
  )}.pdf`;
  doc.save(fileName);
  return fileName;
}
