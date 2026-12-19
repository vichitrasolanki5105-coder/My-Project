import { useMemo } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Loader2,
  Lock,
  Terminal,
  XCircle,
} from "lucide-react";
import {
  buildOutputLineDiff,
  summarizeSubmissionCounts,
} from "../utils/codingResults";
import "./CodingResultsPanel.css";

const ACTION_LOADING_TEXT = {
  run: "Running code against sample test cases...",
  custom: "Executing code with your custom stdin input...",
  submit: "Evaluating code against all visible & hidden test cases...",
};

const MODE_LABEL = {
  sample: "Sample Test Cases",
  custom: "Custom Input",
  submit: "Full Submission",
};

function renderWhitespaceVisible(text) {
  if (text === null) return "∅ (missing line)";
  if (text === "") return "↵ (blank line)";
  return text;
}

export default function CodingResultsPanel({
  submission,
  running = false,
  runningAction = "run",
  selectedCaseIndex = 0,
  onSelectCase,
}) {
  const results = useMemo(
    () => (Array.isArray(submission?.results) ? submission.results : []),
    [submission]
  );

  const safeIndex =
    results.length > 0
      ? Math.min(Math.max(Number(selectedCaseIndex) || 0, 0), results.length - 1)
      : 0;
  const activeCase = results[safeIndex] || null;

  const { passedCount, failedCount, totalCount } = useMemo(
    () => summarizeSubmissionCounts(submission),
    [submission]
  );

  const lineDiff = useMemo(() => {
    if (!activeCase || activeCase.isHidden || activeCase.passed) return null;
    if (submission?.mode === "custom") return null;
    return buildOutputLineDiff(
      activeCase.expectedOutput,
      activeCase.actualOutput
    );
  }, [activeCase, submission?.mode]);

  if (running) {
    return (
      <div
        className="coding-results-panel coding-results-loading"
        role="status"
        aria-live="polite"
      >
        <div className="coding-loading-row">
          <Loader2 size={20} className="coding-spin-icon" />
          <div>
            <strong>
              {ACTION_LOADING_TEXT[runningAction] ||
                "Executing code in isolated sandbox..."}
            </strong>
            <span>
              Previous test results are cleared while compiling &amp; running
              each test case independently.
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (!submission) {
    return null;
  }

  return (
    <section
      className="coding-results-panel"
      aria-label="Test case execution results"
    >
      <div className="coding-results-head">
        <div className="coding-verdict-row">
          {submission.passed ? (
            <CheckCircle2 size={20} className="verdict-pass" />
          ) : (
            <XCircle size={20} className="verdict-fail" />
          )}
          <div className="coding-verdict-text">
            <strong>
              {submission.executionStatus} — {passedCount}/{totalCount} Test
              Cases Passed
            </strong>
            <div className="coding-count-pills">
              <span className="count-pill pass">{passedCount} Passed</span>
              <span className="count-pill fail">{failedCount} Failed</span>
              {submission.mode && (
                <span className="count-pill mode">
                  {MODE_LABEL[submission.mode] || submission.mode}
                </span>
              )}
            </div>
          </div>
        </div>

        <span
          className={`coding-score-badge ${
            submission.passed ? "pass" : "fail"
          }`}
        >
          {submission.score ?? 0}/100
        </span>
      </div>

      {submission.compilationError && (
        <div className="coding-compile-error-box" role="alert">
          <div className="coding-error-heading">
            <AlertTriangle size={15} />
            <strong>Compilation Error</strong>
          </div>
          <pre>{submission.compilationError}</pre>
        </div>
      )}

      {results.length > 0 && (
        <>
          <div
            className="coding-tc-tabs"
            role="tablist"
            aria-label="Test case results selector"
          >
            {results.map((tc, idx) => {
              const isSelected = idx === safeIndex;
              return (
                <button
                  key={tc.testCaseIndex ?? idx}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`coding-tc-tab ${
                    tc.passed ? "tc-pass" : "tc-fail"
                  } ${isSelected ? "active" : ""}`}
                  onClick={() => onSelectCase?.(idx)}
                >
                  <span
                    className={`tc-status-dot ${
                      tc.passed ? "pass" : "fail"
                    }`}
                    aria-hidden="true"
                  />
                  <span>Test Case {tc.testCaseIndex ?? idx + 1}</span>
                  {tc.isHidden && (
                    <Lock size={11} className="tc-lock-icon" aria-label="Hidden" />
                  )}
                </button>
              );
            })}
          </div>

          {activeCase && (
            <div
              className={`coding-tc-detail-card ${
                activeCase.passed ? "tc-pass" : "tc-fail"
              }`}
              role="tabpanel"
            >
              <div className="coding-tc-detail-head">
                <div className="coding-tc-detail-title">
                  <span
                    className={`tc-badge-verdict ${
                      activeCase.passed ? "pass" : "fail"
                    }`}
                  >
                    {activeCase.passed ? "PASS" : "FAIL"}
                  </span>
                  <strong>
                    Test Case {activeCase.testCaseIndex}
                    {activeCase.isHidden ? " (Hidden)" : ""}
                  </strong>
                  <span className="tc-status-desc">
                    • {activeCase.statusDescription}
                  </span>
                </div>

                {(activeCase.time || activeCase.memory) && (
                  <div className="coding-tc-metrics">
                    {activeCase.time && (
                      <span>
                        <Clock size={12} />
                        {activeCase.time}s
                      </span>
                    )}
                    {activeCase.memory && (
                      <span>
                        <Cpu size={12} />
                        {activeCase.memory} KB
                      </span>
                    )}
                  </div>
                )}
              </div>

              {activeCase.isHidden ? (
                <div className="coding-hidden-case-note">
                  <Lock size={15} />
                  <span>
                    {activeCase.passed
                      ? "Hidden test case passed. Input and expected output are hidden."
                      : `Hidden test case failed (${activeCase.statusDescription}). Input and expected output are protected.`}
                  </span>
                </div>
              ) : (
                <div className="coding-tc-io-grid">
                  <div className="coding-io-block">
                    <small>Input</small>
                    <pre>
                      {activeCase.input && activeCase.input !== ""
                        ? activeCase.input
                        : "(empty)"}
                    </pre>
                  </div>

                  <div className="coding-io-block">
                    <small>Expected Output</small>
                    <pre>
                      {activeCase.expectedOutput !== undefined &&
                      activeCase.expectedOutput !== ""
                        ? activeCase.expectedOutput
                        : "(empty)"}
                    </pre>
                  </div>

                  <div
                    className={`coding-io-block ${
                      activeCase.passed ? "io-match" : "io-mismatch"
                    }`}
                  >
                    <small>Your Output</small>
                    <pre>
                      {activeCase.actualOutput !== undefined &&
                      activeCase.actualOutput !== ""
                        ? activeCase.actualOutput
                        : "(no output)"}
                    </pre>
                  </div>
                </div>
              )}

              {lineDiff && lineDiff.hasDiff && (
                <div className="coding-diff-box">
                  <div className="coding-diff-head">
                    <Terminal size={14} />
                    <span>
                      Output Comparison (Expected {lineDiff.expectedLineCount}{" "}
                      {lineDiff.expectedLineCount === 1 ? "line" : "lines"} vs
                      Your {lineDiff.actualLineCount}{" "}
                      {lineDiff.actualLineCount === 1 ? "line" : "lines"})
                    </span>
                  </div>
                  <div className="coding-diff-rows">
                    {lineDiff.rows.map((row) => (
                      <div
                        key={row.lineNumber}
                        className={`coding-diff-row ${
                          row.matches ? "diff-ok" : "diff-bad"
                        }`}
                      >
                        <span className="diff-ln">L{row.lineNumber}</span>
                        <code className="diff-exp">
                          {renderWhitespaceVisible(row.expectedLine)}
                        </code>
                        <code className="diff-act">
                          {renderWhitespaceVisible(row.actualLine)}
                        </code>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeCase.stderr && (
                <div className="coding-runtime-error-box" role="alert">
                  <div className="coding-error-heading">
                    <AlertTriangle size={14} />
                    <strong>Runtime Error / Standard Error</strong>
                  </div>
                  <pre>{activeCase.stderr}</pre>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
