import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  FlaskConical,
  Loader2,
  Lock,
  Play,
  Terminal,
  XCircle,
} from "lucide-react";
import {
  buildOutputLineDiff,
  summarizeSubmissionCounts,
} from "../utils/codingResults";
import "./CodingResultsPanel.css";

const ACTION_LOADING_TEXT = {
  run: "Running code against sample examples & all 10 test cases...",
  custom: "Executing code with your custom stdin input...",
  submit: "Finalizing and saving your submission...",
};

const MODE_LABEL = {
  run: "Full Run (10 Test Cases)",
  sample: "Sample Examples Run",
  custom: "Custom Input Run",
  submit: "Submitted",
};

function renderWhitespaceVisible(text) {
  if (text === null) return "∅ (missing line)";
  if (text === "") return "↵ (blank line)";
  return text;
}

function summarizeRuntimeAndMemory(results = []) {
  const validTimes = results
    .map((r) => Number(r?.time))
    .filter((n) => Number.isFinite(n) && n >= 0);
  const validMemories = results
    .map((r) => Number(r?.memory))
    .filter((n) => Number.isFinite(n) && n > 0);

  return {
    runtime: validTimes.length > 0 ? Math.max(...validTimes).toFixed(3) : null,
    memory: validMemories.length > 0 ? Math.max(...validMemories) : null,
  };
}

export default function CodingResultsPanel({
  submission,
  running = false,
  runningAction = "run",
  activeTab = "testcases",
  onTabChange,
  selectedCaseIndex = 0,
  onSelectCase,
  customStdin = "",
  onCustomStdinChange,
  onRunCustomInput,
  disabled = false,
}) {
  const [internalTab, setInternalTab] = useState("testcases");
  const currentTab = onTabChange ? activeTab : internalTab;
  const switchTab = (tab) => {
    if (onTabChange) onTabChange(tab);
    else setInternalTab(tab);
  };

  // Strict rule: before execution (submission is null) or during execution, show ZERO test cases or PASS/FAIL statuses
  const executedResults = useMemo(
    () => (Array.isArray(submission?.results) ? submission.results : []),
    [submission]
  );

  const exampleResults = useMemo(() => {
    if (!submission) return [];
    if (Array.isArray(submission.exampleResults) && submission.exampleResults.length > 0) {
      return submission.exampleResults;
    }
    if (submission.mode === "sample" || submission.mode === "run") {
      return executedResults
        .filter((r) => !r?.isHidden)
        .slice(0, 3)
        .map((r, idx) => ({
          exampleIndex: idx + 1,
          input: r.input,
          expectedOutput: r.expectedOutput,
          actualOutput: r.actualOutput,
          passed: r.passed,
          statusDescription: r.statusDescription,
          stderr: r.stderr,
          compileOutput: r.compileOutput,
          time: r.time,
          memory: r.memory,
        }));
    }
    return [];
  }, [executedResults, submission]);

  const { passedCount, failedCount, totalCount } = useMemo(
    () => summarizeSubmissionCounts(submission),
    [submission]
  );

  const { runtime, memory } = useMemo(
    () => summarizeRuntimeAndMemory(executedResults),
    [executedResults]
  );

  const activeStderr =
    executedResults.find((r) => r?.stderr)?.stderr ||
    exampleResults.find((e) => e?.stderr)?.stderr ||
    "";

  const programOutputText = useMemo(() => {
    if (!submission || submission.compilationError) return "";
    if (submission.sampleOutput !== undefined && submission.sampleOutput !== "") {
      return submission.sampleOutput;
    }
    const firstVisible = executedResults.find((r) => !r?.isHidden);
    return firstVisible?.actualOutput ?? "";
  }, [executedResults, submission]);

  const handleToggleRow = (idx) => {
    if (!onSelectCase) return;
    onSelectCase(selectedCaseIndex === idx ? -1 : idx);
  };

  return (
    <section
      className="coding-console-shell"
      aria-label="Test Cases and Output Panel"
    >
      <div className="coding-console-header">
        <div
          className="coding-console-tabs"
          role="tablist"
          aria-label="Console view tabs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={currentTab === "testcases"}
            className={`coding-console-tab ${
              currentTab === "testcases" ? "active" : ""
            }`}
            onClick={() => switchTab("testcases")}
          >
            <FlaskConical size={14} />
            <span>Test Cases</span>
            {submission && !running && totalCount > 0 && (
              <span
                className={`console-tab-badge ${
                  submission.passed ? "pass" : "fail"
                }`}
              >
                {passedCount}/{totalCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={currentTab === "output"}
            className={`coding-console-tab ${
              currentTab === "output" ? "active" : ""
            }`}
            onClick={() => switchTab("output")}
          >
            <Terminal size={14} />
            <span>Output</span>
            {submission && !running && (
              <span
                className={`console-status-dot ${
                  submission.passed ? "pass" : "fail"
                }`}
                aria-hidden="true"
              />
            )}
          </button>
        </div>

        {submission && !running && (
          <div className="coding-console-summary">
            <span
              className={`coding-verdict-chip ${
                submission.passed ? "pass" : "fail"
              }`}
            >
              {submission.passed ? (
                <CheckCircle2 size={14} />
              ) : (
                <XCircle size={14} />
              )}
              <span>
                {passedCount}/{totalCount} Test Cases Passed ({failedCount} Failed)
              </span>
            </span>

            {submission.mode && (
              <span className="console-mode-tag">
                {MODE_LABEL[submission.mode] || submission.mode}
              </span>
            )}

            <span
              className={`coding-score-badge ${
                submission.passed ? "pass" : "fail"
              }`}
            >
              {submission.score ?? 0}/100
            </span>
          </div>
        )}
      </div>

      {running ? (
        <div className="coding-console-loading" role="status" aria-live="polite">
          <Loader2 size={20} className="coding-spin-icon" />
          <div>
            <strong>
              {ACTION_LOADING_TEXT[runningAction] ||
                "Executing code in isolated sandbox..."}
            </strong>
            <span>
              Previous results are cleared while evaluating test cases independently.
            </span>
          </div>
        </div>
      ) : (
        <div className="coding-console-body">
          {submission && (submission.finalized || submission.mode === "submit") && (
            <div
              className={`coding-final-banner ${
                submission.autoSubmitted ? "is-auto" : "is-manual"
              }`}
              role="status"
            >
              {submission.autoSubmitted ? (
                <Clock size={16} />
              ) : (
                <CheckCircle2 size={16} />
              )}
              <span>
                {submission.autoSubmitted
                  ? `Time is up! Your code has been automatically submitted. Final Score: ${
                      submission.score ?? 0
                    }/100 (${passedCount}/${totalCount} Test Cases Passed • ${failedCount} Failed).`
                  : `Question Submitted Successfully — Final Score: ${
                      submission.score ?? 0
                    }/100 (${passedCount}/${totalCount} Test Cases Passed • ${failedCount} Failed). This question is now permanently locked.`}
              </span>
            </div>
          )}

          {submission?.compilationError && (
            <div className="coding-compile-error-box" role="alert">
              <div className="coding-error-heading">
                <AlertTriangle size={15} />
                <strong>Compilation Error</strong>
              </div>
              <pre>{submission.compilationError}</pre>
            </div>
          )}

          {/* TEST CASES TAB (Vertical Expandable List Only After Execution) */}
          {currentTab === "testcases" && (
            <div className="coding-tab-pane" role="tabpanel">
              {!submission || executedResults.length === 0 ? (
                <div className="coding-empty-console">
                  Test cases are hidden before execution. Click{" "}
                  <strong>Run Code</strong> to test against sample examples, or{" "}
                  <strong>Submit Code</strong> to evaluate all 10 test cases.
                </div>
              ) : (
                <>
                  <div className="coding-vertical-summary-bar">
                    <span className="summary-total">
                      <strong>
                        {passedCount}/{totalCount} Test Cases Passed
                      </strong>
                    </span>
                    <div className="summary-counters">
                      <span className="count-pill pass">{passedCount} Passed</span>
                      <span className="count-pill fail">{failedCount} Failed</span>
                    </div>
                  </div>

                  <div
                    className="coding-tc-vertical-list"
                    role="list"
                    aria-label="Test case results list"
                  >
                    {executedResults.map((tc, idx) => {
                      const isExpanded = idx === selectedCaseIndex;
                      const diff =
                        !tc.isHidden && !tc.passed
                          ? buildOutputLineDiff(tc.expectedOutput, tc.actualOutput)
                          : null;

                      return (
                        <div
                          key={tc.testCaseIndex ?? idx}
                          role="listitem"
                          className={`coding-tc-row-card ${
                            tc.passed ? "tc-pass" : "tc-fail"
                          } ${isExpanded ? "is-expanded" : ""}`}
                        >
                          <button
                            type="button"
                            className="coding-tc-row-trigger"
                            aria-expanded={isExpanded}
                            onClick={() => handleToggleRow(idx)}
                          >
                            <div className="tc-row-left">
                              <span
                                className={`tc-status-dot ${
                                  tc.passed ? "pass" : "fail"
                                }`}
                                aria-hidden="true"
                              />
                              <strong>
                                Test Case {tc.testCaseIndex ?? idx + 1}
                              </strong>
                              {tc.isHidden && (
                                <span className="tc-hidden-badge">
                                  <Lock size={11} />
                                  Hidden
                                </span>
                              )}
                            </div>

                            <div className="tc-row-right">
                              <span
                                className={`tc-badge-verdict ${
                                  tc.passed ? "pass" : "fail"
                                }`}
                              >
                                {tc.passed ? "PASS" : "FAIL"}
                              </span>
                              {isExpanded ? (
                                <ChevronUp size={15} />
                              ) : (
                                <ChevronDown size={15} />
                              )}
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="coding-tc-row-details">
                              {tc.isHidden ? (
                                <div className="coding-hidden-case-note">
                                  <Lock size={15} />
                                  <div>
                                    <strong>
                                      {tc.statusDescription || (tc.passed ? "Accepted" : "Failed")}
                                      {tc.time ? ` • ${tc.time}s` : ""}
                                      {tc.memory ? ` • ${tc.memory} KB` : ""}
                                    </strong>
                                    <span>
                                      {tc.passed
                                        ? "Hidden test case passed. Confidential input and expected output are hidden."
                                        : `Hidden test case failed (${tc.statusDescription}). Confidential input and expected output are hidden.`}
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <div className="coding-tc-io-stack">
                                  <div className="coding-io-block">
                                    <small>Input</small>
                                    <pre>
                                      {tc.input && tc.input !== ""
                                        ? tc.input
                                        : "(empty)"}
                                    </pre>
                                  </div>

                                  <div className="coding-io-block">
                                    <small>Expected Output</small>
                                    <pre>
                                      {tc.expectedOutput !== undefined &&
                                      tc.expectedOutput !== ""
                                        ? tc.expectedOutput
                                        : "(empty)"}
                                    </pre>
                                  </div>

                                  <div
                                    className={`coding-io-block ${
                                      tc.passed ? "io-match" : "io-mismatch"
                                    }`}
                                  >
                                    <small>Your Output</small>
                                    <pre>
                                      {tc.actualOutput !== undefined &&
                                      tc.actualOutput !== ""
                                        ? tc.actualOutput
                                        : "(no output)"}
                                    </pre>
                                  </div>
                                </div>
                              )}

                              {diff && diff.hasDiff && (
                                <div className="coding-diff-box">
                                  <div className="coding-diff-head">
                                    <Terminal size={14} />
                                    <span>
                                      Line Diff (Expected {diff.expectedLineCount}{" "}
                                      {diff.expectedLineCount === 1
                                        ? "line"
                                        : "lines"}{" "}
                                      vs Your {diff.actualLineCount}{" "}
                                      {diff.actualLineCount === 1
                                        ? "line"
                                        : "lines"}
                                      )
                                    </span>
                                  </div>
                                  <div className="coding-diff-rows">
                                    {diff.rows.map((row) => (
                                      <div
                                        key={row.lineNumber}
                                        className={`coding-diff-row ${
                                          row.matches ? "diff-ok" : "diff-bad"
                                        }`}
                                      >
                                        <span className="diff-ln">
                                          L{row.lineNumber}
                                        </span>
                                        <code className="diff-exp">
                                          {renderWhitespaceVisible(
                                            row.expectedLine
                                          )}
                                        </code>
                                        <code className="diff-act">
                                          {renderWhitespaceVisible(
                                            row.actualLine
                                          )}
                                        </code>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {tc.stderr && (
                                <div
                                  className="coding-runtime-error-box"
                                  role="alert"
                                >
                                  <div className="coding-error-heading">
                                    <AlertTriangle size={14} />
                                    <strong>Runtime Error / Standard Error</strong>
                                  </div>
                                  <pre>{tc.stderr}</pre>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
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

          {/* OUTPUT TAB (Sample Examples + Program Output + Errors) */}
          {currentTab === "output" && (
            <div className="coding-tab-pane" role="tabpanel">
              {!submission ? (
                <div className="coding-empty-console">
                  Click <strong>Run Code</strong> to execute your code against
                  the question examples and inspect actual output, PASS/FAIL
                  status, runtime, and errors.
                </div>
              ) : (
                <div className="coding-output-pane">
                  <div className="coding-output-metrics-row">
                    <div className="output-metric-card">
                      <small>Execution Status</small>
                      <strong
                        className={submission.passed ? "text-pass" : "text-fail"}
                      >
                        <Activity size={14} />
                        {submission.executionStatus || "Completed"}
                      </strong>
                    </div>

                    <div className="output-metric-card">
                      <small>Test Cases</small>
                      <strong>
                        {passedCount}/{totalCount} Passed ({failedCount} Failed)
                      </strong>
                    </div>

                    <div className="output-metric-card">
                      <small>Runtime</small>
                      <strong>
                        <Clock size={14} />
                        {runtime ? `${runtime} s` : "N/A"}
                      </strong>
                    </div>

                    <div className="output-metric-card">
                      <small>Memory Usage</small>
                      <strong>
                        <Cpu size={14} />
                        {memory ? `${memory} KB` : "N/A"}
                      </strong>
                    </div>
                  </div>

                  {activeStderr && (
                    <div className="coding-runtime-error-box" role="alert">
                      <div className="coding-error-heading">
                        <AlertTriangle size={14} />
                        <strong>Runtime Error / Standard Error</strong>
                      </div>
                      <pre>{activeStderr}</pre>
                    </div>
                  )}

                  {/* Question Examples (Example 1, Example 2, Example 3) executed via Judge0 */}
                  {exampleResults.length > 0 && !submission.compilationError && (
                    <div className="coding-examples-output-list">
                      {exampleResults.map((ex, idx) => (
                        <div
                          key={ex.exampleIndex ?? idx}
                          className={`coding-example-output-card ${
                            ex.passed ? "ex-pass" : "ex-fail"
                          }`}
                        >
                          <div className="coding-example-output-head">
                            <strong>
                              Example {ex.exampleIndex ?? idx + 1}
                            </strong>
                            <span
                              className={`tc-badge-verdict ${
                                ex.passed ? "pass" : "fail"
                              }`}
                            >
                              {ex.passed ? "PASS" : "FAIL"}
                            </span>
                          </div>

                          <div className="coding-tc-io-stack">
                            <div className="coding-io-block">
                              <small>Input</small>
                              <pre>
                                {ex.input !== undefined && ex.input !== ""
                                  ? ex.input
                                  : "(empty)"}
                              </pre>
                            </div>

                            <div className="coding-io-block">
                              <small>Expected Output</small>
                              <pre>
                                {ex.expectedOutput !== undefined &&
                                ex.expectedOutput !== ""
                                  ? ex.expectedOutput
                                  : "(empty)"}
                              </pre>
                            </div>

                            <div
                              className={`coding-io-block ${
                                ex.passed ? "io-match" : "io-mismatch"
                              }`}
                            >
                              <small>Actual Output</small>
                              <pre>
                                {ex.actualOutput !== undefined &&
                                ex.actualOutput !== ""
                                  ? ex.actualOutput
                                  : "(no output)"}
                              </pre>
                            </div>
                          </div>

                          {ex.stderr && (
                            <div
                              className="coding-runtime-error-box"
                              role="alert"
                            >
                              <div className="coding-error-heading">
                                <AlertTriangle size={14} />
                                <strong>Runtime Error</strong>
                              </div>
                              <pre>{ex.stderr}</pre>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {!submission.compilationError && exampleResults.length === 0 && (
                    <div className="coding-sample-output-box">
                      <div className="coding-sample-output-head">
                        <Terminal size={14} />
                        <strong>Actual Program Output</strong>
                      </div>
                      <pre>
                        {programOutputText !== ""
                          ? programOutputText
                          : "(no stdout produced)"}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
