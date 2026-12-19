export function summarizeSubmissionCounts(submission) {
  if (!submission) {
    return { passedCount: 0, failedCount: 0, totalCount: 0 };
  }
  const results = Array.isArray(submission.results) ? submission.results : [];
  const totalCount =
    Number(submission.totalCount) > 0
      ? Number(submission.totalCount)
      : results.length;
  const passedCount =
    Number.isFinite(Number(submission.passedCount))
      ? Number(submission.passedCount)
      : results.filter((r) => Boolean(r?.passed)).length;
  const failedCount = Math.max(0, totalCount - passedCount);

  return { passedCount, failedCount, totalCount };
}

export function buildOutputLineDiff(expectedText = "", actualText = "") {
  const normExpected = String(expectedText ?? "").replace(/\r\n?/g, "\n");
  const normActual = String(actualText ?? "").replace(/\r\n?/g, "\n");

  const expectedLines = normExpected === "" ? [""] : normExpected.split("\n");
  const actualLines = normActual === "" ? [""] : normActual.split("\n");
  const maxLines = Math.max(expectedLines.length, actualLines.length);

  const rows = [];
  for (let i = 0; i < maxLines; i += 1) {
    const hasExpected = i < expectedLines.length;
    const hasActual = i < actualLines.length;
    const expectedLine = hasExpected ? expectedLines[i] : null;
    const actualLine = hasActual ? actualLines[i] : null;
    rows.push({
      lineNumber: i + 1,
      expectedLine,
      actualLine,
      matches: hasExpected && hasActual && expectedLine === actualLine,
    });
  }

  return {
    rows,
    expectedLineCount: normExpected === "" ? 0 : expectedLines.length,
    actualLineCount: normActual === "" ? 0 : actualLines.length,
    hasDiff: rows.some((r) => !r.matches),
  };
}
