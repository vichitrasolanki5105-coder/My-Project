import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Loader2,
  Lock,
  Play,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import "./CodingResultsPanel.css";

const ACTION_LOADING_TEXT = {
  run: "Running Sample Test Cases and all 10 Actual Test Cases...",
  custom: "Executing code with your custom stdin input...",
  submit: "Finalizing and saving your submission...",
};

function formatExecTime(val) {
  const num = Number(val);
  if (val !== null && val !== undefined && val !== "" && Number.isFinite(num) && num >= 0) {
    return `${num.toFixed(2)}s`;
  }
  return "N/A";
}

function formatMemory(val) {
  const num = Number(val);
  if (val !== null && val !== undefined && val !== "" && Number.isFinite(num) && num > 0) {
    return `${Math.round(num)} KB`;
  }
  return "N/A";
}

export default function CodingResultsPanel({
  submission,
  running = false,
  runningAction = "run",
  onRunCode,
  customStdin = "",
  onCustomStdinChange,
  onRunCustomInput,
  disabled = false,
}) {
  // Two separate tabs: "sample" (Sample Test Case) and "actual" (Actual Test Case)
  const [activeTab, setActiveTab] = useState("sample");

  const sampleResults = useMemo(() => {
    if (!submission) return [];
    if (Array.isArray(submission.sampleResults)) {
      return submission.sampleResults;
    }
    if (Array.isArray(submission.exampleResults)) {
      return submission.exampleResults;
    }
    return [];
  }, [submission]);

  const actualResults = useMemo(() => {
    if (!submission) return [];
    if (Array.isArray(submission.actualResults)) {
      return submission.actualResults;
    }
    return [];
  }, [submission]);

  const samplePassed = Number.isFinite(Number(submission?.samplePassedCount))
    ? Number(submission.samplePassedCount)
    : sampleResults.filter((r) => r?.passed).length;
  const sampleTotal = Number.isFinite(Number(submission?.sampleTotalCount))
    ? Number(submission.sampleTotalCount)
    : sampleResults.length;
  const sampleFailed = Math.max(0, sampleTotal - samplePassed);

  const actualPassed = Number.isFinite(Number(submission?.actualPassedCount))
    ? Number(submission.actualPassedCount)
    : actualResults.filter((r) => r?.passed).length;
  const actualTotal = Number.isFinite(Number(submission?.actualTotalCount))
    ? Number(submission.actualTotalCount)
    : actualResults.length;
  const actualFailed = Number.isFinite(Number(submission?.actualFailedCount))
    ? Number(submission.actualFailedCount)
    : Math.max(0, actualTotal - actualPassed);

  const hasRunResults = Boolean(submission) && !running;
  const hasActualResults = hasRunResults && actualResults.length > 0;

  return (
    <section
      className="coding-console-shell tc-panel-v2"
      aria-label="Sample and Actual Test Cases Panel"
    >
      {/* Top Bar: Two Separate Tabs + Run Code Button on the Top-Right */}
      <div className="tc-panel-topbar">
        <div
          className="tc-panel-tabs"
          role="tablist"
          aria-label="Test case groups"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "sample"}
            className={`tc-panel-tab ${activeTab === "sample" ? "active" : ""}`}
            onClick={() => setActiveTab("sample")}
          >
            <FlaskConical size={14} />
            <span>Sample Test Case</span>
            {hasRunResults && sampleTotal > 0 && (
              <span
                className={`tc-tab-count ${
                  sampleFailed === 0 ? "pass" : "fail"
                }`}
              >
                {samplePassed}/{sampleTotal}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "actual"}
            className={`tc-panel-tab ${activeTab === "actual" ? "active" : ""}`}
            onClick={() => setActiveTab("actual")}
          >
            <ShieldCheck size={14} />
            <span>Actual Test Case</span>
            {hasActualResults && (
              <span
                className={`tc-tab-count ${
                  actualFailed === 0 ? "pass" : "fail"
                }`}
              >
                {actualPassed}/{actualTotal}
              </span>
            )}
          </button>
        </div>

        <div className="tc-panel-actions">
          {onRunCode && (
            <button
              type="button"
              className="tc-panel-run-btn"
              disabled={disabled || running}
              onClick={onRunCode}
            >
              {running && runningAction === "run" ? (
                <Loader2 size={14} className="coding-spin-icon" />
              ) : (
                <Play size={14} />
              )}
              <span>{running && runningAction === "run" ? "Running..." : "Run Code"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Loading State */}
      {running ? (
        <div className="coding-console-loading" role="status" aria-live="polite">
          <Loader2 size={20} className="coding-spin-icon" />
          <div>
            <strong>
              {ACTION_LOADING_TEXT[runningAction] ||
                "Executing code in isolated sandbox..."}
            </strong>
            <span>
              Sample examples and all 10 hidden test cases are evaluated as separate groups.
            </span>
          </div>
        </div>
      ) : (
        <div className="tc-panel-body">
          {/* Compilation Error Banner */}
          {submission?.compilationError && (
            <div className="coding-compile-error-box" role="alert">
              <div className="coding-error-heading">
                <AlertTriangle size={15} />
                <strong>Compilation Error</strong>
              </div>
              <pre>{submission.compilationError}</pre>
            </div>
          )}

          {/* TAB 1: SAMPLE TEST CASE (Examples ONLY) */}
          {activeTab === "sample" && (
            <div className="tc-tab-content" role="tabpanel">
              {!hasRunResults || sampleResults.length === 0 ? (
                <div className="tc-empty-state">
                  <FlaskConical size={22} />
                  <p>
                    Click <strong>Run Code</strong> to execute the question&apos;s sample examples and view input, expected output, your output, execution time, and status.
                  </p>
                </div>
              ) : (
                <>
                  <div className="tc-counter-bar">
                    <span className="tc-counter-title">
                      Sample Test Cases ({sampleTotal})
                    </span>
                    <div className="tc-counter-badges">
                      <span className="tc-counter-pill pass">
                        <CheckCircle2 size={13} />
                        Passed: {samplePassed}
                      </span>
                      <span className="tc-counter-divider">|</span>
                      <span className="tc-counter-pill fail">
                        <XCircle size={13} />
                        Failed: {sampleFailed}
                      </span>
                    </div>
                  </div>

                  <div className="tc-table-scroll">
                    <table className="tc-results-table">
                      <thead>
                        <tr>
                          <th>Test Case</th>
                          <th>Input</th>
                          <th>Expected Output</th>
                          <th>Your Output</th>
                          <th>Time</th>
                          <th>Status</th>
                          <th>Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sampleResults.map((tc, idx) => (
                          <tr
                            key={`sample-${tc.testCaseIndex ?? idx}`}
                            className={tc.passed ? "row-pass" : "row-fail"}
                          >
                            <td className="tc-cell-name">
                              Sample Test Case {tc.testCaseIndex ?? idx + 1}
                            </td>
                            <td>
                              <pre className="tc-cell-pre">
                                {tc.input !== undefined && tc.input !== ""
                                  ? tc.input
                                  : "(empty)"}
                              </pre>
                            </td>
                            <td>
                              <pre className="tc-cell-pre">
                                {tc.expectedOutput !== undefined &&
                                tc.expectedOutput !== ""
                                  ? tc.expectedOutput
                                  : "(empty)"}
                              </pre>
                            </td>
                            <td>
                              <pre
                                className={`tc-cell-pre ${
                                  tc.passed ? "out-pass" : "out-fail"
                                }`}
                              >
                                {tc.actualOutput !== undefined &&
                                tc.actualOutput !== ""
                                  ? tc.actualOutput
                                  : "(no output)"}
                              </pre>
                              {tc.stderr && (
                                <pre className="tc-cell-stderr">{tc.stderr}</pre>
                              )}
                            </td>
                            <td className="tc-cell-mono">
                              {formatExecTime(tc.time)}
                            </td>
                            <td className="tc-cell-status">
                              {tc.statusDescription ||
                                (tc.passed ? "Accepted" : "Wrong Answer")}
                            </td>
                            <td>
                              <span
                                className={`tc-verdict-badge ${
                                  tc.passed ? "pass" : "fail"
                                }`}
                              >
                                {tc.passed ? "PASS" : "FAIL"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {onCustomStdinChange && (
                <div className="coding-custom-stdin-inline">
                  <div className="coding-custom-stdin-head">
                    <label htmlFor="custom-stdin-input">
                      Custom Input (stdin)
                    </label>
                    {customStdin.trim() && onRunCustomInput && (
                      <button
                        type="button"
                        className="coding-custom-run-btn"
                        disabled={disabled || running}
                        onClick={onRunCustomInput}
                      >
                        <Play size={12} />
                        <span>Run Custom Input</span>
                      </button>
                    )}
                  </div>
                  <textarea
                    id="custom-stdin-input"
                    rows={2}
                    value={customStdin}
                    disabled={disabled || running}
                    onChange={(e) => onCustomStdinChange(e.target.value)}
                    placeholder="Optional custom stdin input to test your code..."
                  />
                </div>
              )}
            </div>
          )}

          {/* TAB 2: ACTUAL TEST CASE (10 Hidden Test Cases ONLY) */}
          {activeTab === "actual" && (
            <div className="tc-tab-content" role="tabpanel">
              {!hasActualResults ? (
                <div className="tc-empty-state">
                  <Lock size={22} />
                  <p>Run your code to evaluate actual test cases.</p>
                  <span>
                    All 10 hidden test cases remain confidential before and after execution.
                  </span>
                </div>
              ) : (
                <>
                  <div className="tc-counter-bar">
                    <span className="tc-counter-title">
                      Actual Test Cases (Hidden Evaluation)
                    </span>
                    <div className="tc-counter-badges">
                      <span className="tc-counter-pill pass">
                        <CheckCircle2 size={13} />
                        Passed: {actualPassed}
                      </span>
                      <span className="tc-counter-divider">|</span>
                      <span className="tc-counter-pill fail">
                        <XCircle size={13} />
                        Failed: {actualFailed}
                      </span>
                    </div>
                  </div>

                  <div className="tc-table-scroll">
                    <table className="tc-results-table">
                      <thead>
                        <tr>
                          <th>Test Case</th>
                          <th>Execution Status</th>
                          <th>Execution Time</th>
                          <th>Memory</th>
                          <th>Result</th>
                        </tr>
                      </thead>
                      <tbody>
                        {actualResults.map((tc, idx) => (
                          <tr
                            key={`actual-${tc.testCaseIndex ?? idx}`}
                            className={tc.passed ? "row-pass" : "row-fail"}
                          >
                            <td className="tc-cell-name">
                              <span className="tc-actual-label">
                                <Lock size={12} />
                                Test Case {tc.testCaseIndex ?? idx + 1}
                              </span>
                            </td>
                            <td className="tc-cell-status">
                              {tc.statusDescription ||
                                (tc.passed ? "Accepted" : "Wrong Answer")}
                              {tc.stderr && (
                                <pre className="tc-cell-stderr">{tc.stderr}</pre>
                              )}
                            </td>
                            <td className="tc-cell-mono">
                              {formatExecTime(tc.time)}
                            </td>
                            <td className="tc-cell-mono">
                              {formatMemory(tc.memory)}
                            </td>
                            <td>
                              <span
                                className={`tc-verdict-badge ${
                                  tc.passed ? "pass" : "fail"
                                }`}
                              >
                                {tc.passed ? "PASS" : "FAIL"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
