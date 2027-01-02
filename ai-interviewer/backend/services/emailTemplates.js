function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeName(name) {
  const cleaned = String(name || "").trim();
  return cleaned || "there";
}

function renderEmailShell({ preheader, title, subtitle, bodyHtml, ctaLabel, ctaUrl, footerNote }) {
  const safePreheader = escapeHtml(preheader || title);
  const safeTitle = escapeHtml(title);
  const safeSubtitle = subtitle ? `<p style="margin:6px 0 0;color:#c4b5fd;font-size:14px;line-height:1.5;">${escapeHtml(subtitle)}</p>` : "";
  const buttonHtml =
    ctaLabel && ctaUrl
      ? `
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:26px 0 10px;">
          <tr>
            <td align="center" style="border-radius:10px;background:linear-gradient(135deg,#7c3aed,#9333ea);">
              <a href="${escapeHtml(ctaUrl)}" target="_blank" rel="noopener noreferrer"
                style="display:inline-block;padding:13px 26px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px;">
                ${escapeHtml(ctaLabel)} &rarr;
              </a>
            </td>
          </tr>
        </table>
      `
      : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#07070f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#e2e8f0;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${safePreheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#07070f;padding:32px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background-color:#111122;border:1px solid #2b234d;border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px;background:linear-gradient(135deg,#1d143b 0%,#120d26 100%);border-bottom:1px solid #2b234d;">
              <div style="font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#a78bfa;margin-bottom:10px;">
                &#9679; InterviewAI
              </div>
              <h1 style="margin:0;font-size:24px;line-height:1.25;color:#ffffff;font-weight:800;">
                ${safeTitle}
              </h1>
              ${safeSubtitle}
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px;font-size:15px;line-height:1.65;color:#d6d3e8;">
              ${bodyHtml}
              ${buttonHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#0b0b16;border-top:1px solid #221c3c;font-size:12px;line-height:1.5;color:#94a3b8;">
              ${escapeHtml(footerNote || "You received this email from InterviewAI. Manage your email preferences anytime inside your Dashboard Notification Settings.")}
              <div style="margin-top:6px;color:#64748b;">&copy; ${new Date().getFullYear()} InterviewAI</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildWelcomeEmail({ name, appUrl }) {
  const firstName = safeName(name);
  const subject = "Welcome to InterviewAI — Your AI Interview Coach is Ready";

  const bodyHtml = `
    <p style="margin:0 0 14px;">Hi <strong style="color:#ffffff;">${escapeHtml(firstName)}</strong>,</p>
    <p style="margin:0 0 16px;">Welcome to <strong style="color:#c4b5fd;">InterviewAI</strong>! Your account is ready, and you can now start preparing smarter for your next technical, coding, or HR interview.</p>
    <p style="margin:0 0 10px;font-weight:700;color:#ffffff;">Here is what you can explore:</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 18px;">
      <tr><td style="padding:8px 12px;background:#191532;border:1px solid #2f2654;border-radius:10px;margin-bottom:8px;">
        <strong style="color:#e9d5ff;">3-Stage Mock Interviews:</strong> Practice MCQ, Coding, and Written &amp; Voice rounds with instant AI feedback.
      </td></tr>
      <tr><td style="height:8px;"></td></tr>
      <tr><td style="padding:8px 12px;background:#191532;border:1px solid #2f2654;border-radius:10px;">
        <strong style="color:#e9d5ff;">Resume-Personalized Prep:</strong> Upload your PDF resume for role- and skill-specific questions.
      </td></tr>
      <tr><td style="height:8px;"></td></tr>
      <tr><td style="padding:8px 12px;background:#191532;border:1px solid #2f2654;border-radius:10px;">
        <strong style="color:#e9d5ff;">Practice Mode &amp; Coding Editor:</strong> Sharpen core CS subjects and solve problems in Java, Python, C++, or JavaScript.
      </td></tr>
      <tr><td style="height:8px;"></td></tr>
      <tr><td style="padding:8px 12px;background:#191532;border:1px solid #2f2654;border-radius:10px;">
        <strong style="color:#e9d5ff;">AI Learning Roadmap &amp; Leaderboard:</strong> Turn weak areas into daily targets and benchmark your progress.
      </td></tr>
    </table>
    <p style="margin:0;">Ready to begin your first session?</p>
  `;

  const text = [
    `Hi ${firstName},`,
    "",
    "Welcome to InterviewAI! Your account is ready.",
    "",
    "Here is what you can explore:",
    "- 3-Stage Mock Interviews: MCQ, Coding, and Written & Voice rounds with AI feedback.",
    "- Resume-Personalized Prep: Upload your PDF resume for tailored questions.",
    "- Practice Mode & Coding Editor: Java, Python, C++, and JavaScript.",
    "- AI Learning Roadmap & Leaderboard: Track weak areas and progress.",
    "",
    `Open your dashboard: ${appUrl}/dashboard`,
  ].join("\n");

  return {
    subject,
    html: renderEmailShell({
      preheader: "Welcome to InterviewAI! Start practicing interviews with AI feedback.",
      title: `Welcome, ${firstName}!`,
      subtitle: "Your personal AI interview preparation workspace is live.",
      bodyHtml,
      ctaLabel: "Go to Dashboard",
      ctaUrl: `${appUrl}/dashboard`,
    }),
    text,
  };
}

function buildInterviewCompletionEmail({
  name,
  role,
  difficulty,
  score,
  performance,
  totalQuestions,
  interviewMode,
  resultsUrl,
}) {
  const firstName = safeName(name);
  const hasScore = Number.isFinite(Number(score));
  const scoreDisplay = hasScore ? `${Math.round(Number(score))}/100` : "Pending";
  const subject = `Interview Completed: ${role || "Mock Interview"}${hasScore ? ` (${scoreDisplay})` : ""}`;

  const bodyHtml = `
    <p style="margin:0 0 14px;">Hi <strong style="color:#ffffff;">${escapeHtml(firstName)}</strong>,</p>
    <p style="margin:0 0 18px;">Great job completing your <strong style="color:#c4b5fd;">${escapeHtml(role || "Mock Interview")}</strong> session!</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#191532;border:1px solid #2f2654;border-radius:12px;margin:0 0 18px;">
      <tr>
        <td style="padding:16px 20px;width:50%;border-right:1px solid #2f2654;">
          <div style="font-size:12px;text-transform:uppercase;color:#a78bfa;letter-spacing:0.06em;">Status</div>
          <div style="font-size:18px;font-weight:800;color:#34d399;margin-top:4px;">Completed</div>
        </td>
        <td style="padding:16px 20px;width:50%;">
          <div style="font-size:12px;text-transform:uppercase;color:#a78bfa;letter-spacing:0.06em;">Overall Score</div>
          <div style="font-size:18px;font-weight:800;color:#ffffff;margin-top:4px;">${escapeHtml(scoreDisplay)}</div>
        </td>
      </tr>
      <tr>
        <td colspan="2" style="padding:12px 20px;border-top:1px solid #2f2654;font-size:13px;color:#cbd5e1;">
          Mode: <strong style="color:#ffffff;">${escapeHtml(interviewMode || "Interview")}</strong>
          &nbsp;&bull;&nbsp;
          Difficulty: <strong style="color:#ffffff;">${escapeHtml(difficulty || "Medium")}</strong>
          ${performance ? `&nbsp;&bull;&nbsp; Rating: <strong style="color:#c4b5fd;">${escapeHtml(performance)}</strong>` : ""}
          ${totalQuestions ? `&nbsp;&bull;&nbsp; Questions: <strong style="color:#ffffff;">${escapeHtml(totalQuestions)}</strong>` : ""}
        </td>
      </tr>
    </table>
    <p style="margin:0;">Open your dashboard to inspect question-by-question feedback and review your full results.</p>
  `;

  const text = [
    `Hi ${firstName},`,
    "",
    `You completed your ${role || "Mock Interview"} session!`,
    `Status: Completed`,
    `Overall Score: ${scoreDisplay}`,
    `Mode: ${interviewMode || "Interview"} | Difficulty: ${difficulty || "Medium"}`,
    performance ? `Performance: ${performance}` : "",
    "",
    `View detailed results: ${resultsUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  return {
    subject,
    html: renderEmailShell({
      preheader: `Your ${role || "mock"} interview is complete — Score: ${scoreDisplay}`,
      title: "Interview Completed",
      subtitle: `${role || "Mock Interview"} • ${difficulty || "Medium"}`,
      bodyHtml,
      ctaLabel: "View Detailed Results",
      ctaUrl: resultsUrl,
    }),
    text,
  };
}

function buildPerformanceReportEmail({
  name,
  role,
  overallScore,
  mcqScore,
  codingScore,
  voiceWrittenScore,
  strengths = [],
  suggestions = [],
  resultsUrl,
}) {
  const firstName = safeName(name);
  const subject = `Performance Report: ${role || "InterviewAI"} (${Math.round(Number(overallScore) || 0)}/100)`;

  const sections = [];
  if (Number.isFinite(Number(mcqScore))) {
    sections.push({ label: "MCQ Round", value: `${Math.round(Number(mcqScore))}%` });
  }
  if (Number.isFinite(Number(codingScore))) {
    sections.push({ label: "Coding Round", value: `${Math.round(Number(codingScore))}%` });
  }
  if (Number.isFinite(Number(voiceWrittenScore))) {
    sections.push({
      label: "Written & Voice",
      value: `${Math.round(Number(voiceWrittenScore))}%`,
    });
  }

  const sectionCells = sections
    .map(
      (s) => `
      <td style="padding:14px 12px;text-align:center;background:#191532;border:1px solid #2f2654;border-radius:10px;">
        <div style="font-size:11px;text-transform:uppercase;color:#a78bfa;letter-spacing:0.05em;">${escapeHtml(s.label)}</div>
        <div style="font-size:20px;font-weight:800;color:#ffffff;margin-top:4px;">${escapeHtml(s.value)}</div>
      </td>`
    )
    .join('<td style="width:10px;"></td>');

  const safeStrengths = Array.isArray(strengths) ? strengths.filter(Boolean).slice(0, 4) : [];
  const safeSuggestions = Array.isArray(suggestions)
    ? suggestions.filter(Boolean).slice(0, 4)
    : [];

  const strengthsHtml =
    safeStrengths.length > 0
      ? `
        <p style="margin:18px 0 8px;font-weight:700;color:#34d399;">Key Strengths</p>
        <ul style="margin:0;padding-left:20px;color:#d6d3e8;">
          ${safeStrengths.map((item) => `<li style="margin-bottom:4px;">${escapeHtml(item)}</li>`).join("")}
        </ul>`
      : "";

  const suggestionsHtml =
    safeSuggestions.length > 0
      ? `
        <p style="margin:18px 0 8px;font-weight:700;color:#fbbf24;">Improvement Suggestions</p>
        <ul style="margin:0;padding-left:20px;color:#d6d3e8;">
          ${safeSuggestions.map((item) => `<li style="margin-bottom:4px;">${escapeHtml(item)}</li>`).join("")}
        </ul>`
      : "";

  const bodyHtml = `
    <p style="margin:0 0 14px;">Hi <strong style="color:#ffffff;">${escapeHtml(firstName)}</strong>,</p>
    <p style="margin:0 0 16px;">Here is the performance summary from your recent <strong style="color:#c4b5fd;">${escapeHtml(role || "Interview")}</strong>.</p>
    <div style="padding:14px 18px;background:#1d143b;border:1px solid #4c1d95;border-radius:12px;margin-bottom:16px;">
      <span style="font-size:12px;text-transform:uppercase;color:#c4b5fd;letter-spacing:0.06em;">Overall Score</span>
      <div style="font-size:28px;font-weight:800;color:#ffffff;margin-top:2px;">${Math.round(Number(overallScore) || 0)}<span style="font-size:16px;color:#94a3b8;"> / 100</span></div>
    </div>
    ${sections.length > 0 ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>${sectionCells}</tr></table>` : ""}
    ${strengthsHtml}
    ${suggestionsHtml}
  `;

  const text = [
    `Hi ${firstName},`,
    "",
    `Performance Report for ${role || "Interview"}`,
    `Overall Score: ${Math.round(Number(overallScore) || 0)}/100`,
    ...sections.map((s) => `${s.label}: ${s.value}`),
    ...(safeStrengths.length > 0 ? ["", "Strengths:", ...safeStrengths.map((s) => `- ${s}`)] : []),
    ...(safeSuggestions.length > 0
      ? ["", "Improvement Suggestions:", ...safeSuggestions.map((s) => `- ${s}`)]
      : []),
    "",
    `View full analytics: ${resultsUrl}`,
  ].join("\n");

  return {
    subject,
    html: renderEmailShell({
      preheader: `Your performance report for ${role || "InterviewAI"} is ready.`,
      title: "Your Performance Report",
      subtitle: `${role || "Mock Interview"} Breakdown`,
      bodyHtml,
      ctaLabel: "Open Analytics Dashboard",
      ctaUrl: resultsUrl,
    }),
    text,
  };
}

function buildLearningRoadmapEmail({
  name,
  targetRole,
  totalTopics,
  nextTopic,
  roadmapUrl,
}) {
  const firstName = safeName(name);
  const subject = `Your Personalized Learning Roadmap is Ready (${targetRole || "InterviewAI"})`;

  const bodyHtml = `
    <p style="margin:0 0 14px;">Hi <strong style="color:#ffffff;">${escapeHtml(firstName)}</strong>,</p>
    <p style="margin:0 0 16px;">Your personalized AI Learning Roadmap for <strong style="color:#c4b5fd;">${escapeHtml(targetRole || "your target role")}</strong> has been generated from your real performance data.</p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#191532;border:1px solid #2f2654;border-radius:12px;margin:0 0 18px;">
      <tr>
        <td style="padding:14px 18px;width:50%;border-right:1px solid #2f2654;">
          <div style="font-size:12px;text-transform:uppercase;color:#a78bfa;">Recommended Next Topic</div>
          <div style="font-size:16px;font-weight:700;color:#ffffff;margin-top:4px;">${escapeHtml(nextTopic || "Core Fundamentals")}</div>
        </td>
        <td style="padding:14px 18px;width:50%;">
          <div style="font-size:12px;text-transform:uppercase;color:#a78bfa;">Topics Planned</div>
          <div style="font-size:16px;font-weight:700;color:#ffffff;margin-top:4px;">${escapeHtml(totalTopics || 0)} Topics</div>
        </td>
      </tr>
    </table>
    <p style="margin:0;">Follow the daily learning targets, practice weak topics, and mark each module complete to track your readiness.</p>
  `;

  const text = [
    `Hi ${firstName},`,
    "",
    `Your personalized Learning Roadmap for ${targetRole || "your target role"} is ready!`,
    `Topics Planned: ${totalTopics || 0}`,
    `Recommended Next Topic: ${nextTopic || "Core Fundamentals"}`,
    "",
    `Open your roadmap: ${roadmapUrl}`,
  ].join("\n");

  return {
    subject,
    html: renderEmailShell({
      preheader: `Start your personalized roadmap for ${targetRole || "InterviewAI"}.`,
      title: "Learning Roadmap Ready",
      subtitle: `Tailored plan for ${targetRole || "your next interview"}`,
      bodyHtml,
      ctaLabel: "Open Learning Roadmap",
      ctaUrl: roadmapUrl,
    }),
    text,
  };
}

function buildPasswordResetEmail({ name, resetUrl, expiresMinutes = 60 }) {
  const firstName = safeName(name);
  const subject = "Reset Your InterviewAI Password";

  const bodyHtml = `
    <p style="margin:0 0 14px;">Hi <strong style="color:#ffffff;">${escapeHtml(firstName)}</strong>,</p>
    <p style="margin:0 0 16px;">We received a request to reset your InterviewAI account password. Click the button below to choose a new password.</p>
    <p style="margin:0 0 12px;padding:12px 16px;background:#1f1636;border-left:3px solid #a855f7;border-radius:6px;font-size:13px;color:#e2e8f0;">
      This secure link expires in <strong>${escapeHtml(expiresMinutes)} minutes</strong>. If you did not request a password reset, you can safely ignore this email—your password will remain unchanged.
    </p>
    <p style="margin:14px 0 0;font-size:12px;color:#94a3b8;word-break:break-all;">
      If the button does not work, copy and paste this URL into your browser:<br />
      <a href="${escapeHtml(resetUrl)}" style="color:#c4b5fd;">${escapeHtml(resetUrl)}</a>
    </p>
  `;

  const text = [
    `Hi ${firstName},`,
    "",
    "We received a request to reset your InterviewAI password.",
    `Reset your password here (valid for ${expiresMinutes} minutes):`,
    resetUrl,
    "",
    "If you did not request this, you can safely ignore this email.",
  ].join("\n");

  return {
    subject,
    html: renderEmailShell({
      preheader: "Use this link to securely reset your InterviewAI password.",
      title: "Password Reset Request",
      subtitle: "Security notification for your account",
      bodyHtml,
      ctaLabel: "Reset Password",
      ctaUrl: resetUrl,
      footerNote: "This is a security email requested for your InterviewAI account. Never share this link with anyone.",
    }),
    text,
  };
}

function buildSignupOtpEmail({ name, otp, expiresMinutes = 5 }) {
  const firstName = safeName(name);
  const subject = "Verify Your InterviewAI Email — One-Time Code";

  const bodyHtml = `
    <p style="margin:0 0 14px;">Hi <strong style="color:#ffffff;">${escapeHtml(firstName)}</strong>,</p>
    <p style="margin:0 0 16px;">Use the 6-digit verification code below to complete your InterviewAI account signup:</p>
    <div style="margin:18px 0;padding:18px;background:#191532;border:1px solid #4c1d95;border-radius:12px;text-align:center;">
      <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#a78bfa;margin-bottom:6px;">Verification Code</div>
      <div style="font-size:32px;font-weight:800;letter-spacing:0.28em;color:#ffffff;font-family:monospace;">${escapeHtml(otp)}</div>
    </div>
    <p style="margin:0 0 12px;font-size:13.5px;color:#cbd5e1;">
      This code expires in <strong>${escapeHtml(expiresMinutes)} minutes</strong>. For your security, do not share this code with anyone.
    </p>
  `;

  const text = [
    `Hi ${firstName},`,
    "",
    "Use the 6-digit verification code below to complete your InterviewAI signup:",
    "",
    `OTP: ${otp}`,
    "",
    `This code expires in ${expiresMinutes} minutes. Do not share it with anyone.`,
  ].join("\n");

  return {
    subject,
    html: renderEmailShell({
      preheader: "Your InterviewAI 6-digit email verification code.",
      title: "Verify Your Email",
      subtitle: "Complete your InterviewAI registration",
      bodyHtml,
      footerNote: "If you did not try to sign up for InterviewAI, you can safely ignore this email.",
    }),
    text,
  };
}

module.exports = {
  buildWelcomeEmail,
  buildInterviewCompletionEmail,
  buildPerformanceReportEmail,
  buildLearningRoadmapEmail,
  buildPasswordResetEmail,
  buildSignupOtpEmail,
};
