const { normalizeLanguage } = require("../data/codingQuestions");

const DEFAULT_JUDGE0_URL = "https://ce.judge0.com";
const DEFAULT_TIMEOUT_MS = 20000;

// Fallback Judge0 CE language IDs for JavaScript (Node.js), Python 3, Java (OpenJDK), C++ (GCC)
const FALLBACK_LANGUAGE_IDS = {
  javascript: 63,
  python: 71,
  java: 62,
  cpp: 54,
};

let cachedLanguageMap = null;
let cachedLanguageMapAt = 0;

class CodeExecutionError extends Error {
  constructor(
    message,
    { statusCode = 502, code = "CODE_EXECUTION_ERROR" } = {}
  ) {
    super(message);
    this.name = "CodeExecutionError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

function getExecutorConfig() {
  const baseUrl = String(process.env.JUDGE0_API_URL || DEFAULT_JUDGE0_URL)
    .trim()
    .replace(/\/+$/, "");

  const apiKey = String(process.env.JUDGE0_API_KEY || "").trim();
  const authToken = String(process.env.JUDGE0_AUTH_TOKEN || "").trim();

  const headers = {
    "Content-Type": "application/json",
  };

  if (apiKey) {
    headers["X-RapidAPI-Key"] = apiKey;
    try {
      headers["X-RapidAPI-Host"] = new URL(baseUrl).host;
    } catch {
      // Ignore host header if URL malformed
    }
  }

  if (authToken) {
    headers["X-Auth-Token"] = authToken;
  }

  return { baseUrl, headers };
}

function encodeBase64(text) {
  return Buffer.from(String(text ?? ""), "utf8").toString("base64");
}

function decodeBase64(b64) {
  if (!b64) return "";
  try {
    return Buffer.from(String(b64), "base64").toString("utf8");
  } catch {
    return String(b64);
  }
}

function normalizeProgramOutput(text) {
  return String(text ?? "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .trim();
}

function getEnvOverrideLanguageId(lang) {
  const envMap = {
    javascript: process.env.JUDGE0_LANG_JS,
    python: process.env.JUDGE0_LANG_PYTHON,
    java: process.env.JUDGE0_LANG_JAVA,
    cpp: process.env.JUDGE0_LANG_CPP,
  };
  const val = Number(envMap[lang]);
  return Number.isFinite(val) && val > 0 ? val : null;
}

async function resolveJudge0LanguageId(language) {
  const lang = normalizeLanguage(language);
  const override = getEnvOverrideLanguageId(lang);
  if (override) return override;

  const now = Date.now();
  if (cachedLanguageMap && now - cachedLanguageMapAt < 10 * 60 * 1000) {
    return cachedLanguageMap[lang] || FALLBACK_LANGUAGE_IDS[lang];
  }

  const { baseUrl, headers } = getExecutorConfig();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`${baseUrl}/languages`, {
      headers,
      signal: controller.signal,
    });
    if (!res.ok) {
      return FALLBACK_LANGUAGE_IDS[lang];
    }
    const list = await res.json();
    if (!Array.isArray(list)) {
      return FALLBACK_LANGUAGE_IDS[lang];
    }

    const pickHighest = (matcher) => {
      const matches = list
        .filter((item) => matcher.test(String(item?.name || "")))
        .sort((a, b) => Number(b.id) - Number(a.id));
      return matches[0]?.id;
    };

    cachedLanguageMap = {
      javascript:
        pickHighest(/^JavaScript\s*\(Node\.js/i) ||
        FALLBACK_LANGUAGE_IDS.javascript,
      python:
        pickHighest(/^Python\s*\(3\./i) || FALLBACK_LANGUAGE_IDS.python,
      java: pickHighest(/^Java\s*\(/i) || FALLBACK_LANGUAGE_IDS.java,
      cpp: pickHighest(/^C\+\+\s*\(GCC/i) || FALLBACK_LANGUAGE_IDS.cpp,
    };
    cachedLanguageMapAt = now;
    return cachedLanguageMap[lang] || FALLBACK_LANGUAGE_IDS[lang];
  } catch {
    return FALLBACK_LANGUAGE_IDS[lang];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sends a single submission to an external sandboxed Judge0 server.
 * Candidate code NEVER executes inside the main Express backend process.
 */
async function executeInExternalSandbox({
  code,
  language,
  stdin = "",
  expectedOutput,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const sourceCode = String(code || "");
  if (!sourceCode.trim()) {
    throw new CodeExecutionError("Code cannot be empty.", {
      statusCode: 400,
      code: "EMPTY_CODE",
    });
  }

  const languageId = await resolveJudge0LanguageId(language);
  const { baseUrl, headers } = getExecutorConfig();

  const payload = {
    source_code: encodeBase64(sourceCode),
    language_id: languageId,
    stdin: encodeBase64(stdin),
    cpu_time_limit: 5,
    wall_time_limit: 10,
  };

  if (expectedOutput !== undefined) {
    payload.expected_output = encodeBase64(normalizeProgramOutput(expectedOutput));
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetch(
      `${baseUrl}/submissions?base64_encoded=true&wait=true`,
      {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      }
    );
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new CodeExecutionError(
        "Sandboxed code execution timed out. Check for infinite loops or try again.",
        { statusCode: 504, code: "SANDBOX_TIMEOUT" }
      );
    }
    throw new CodeExecutionError(
      `Unable to reach external code execution sandbox (${baseUrl}). Configure JUDGE0_API_URL in backend/.env if needed.`,
      { statusCode: 502, code: "SANDBOX_UNREACHABLE" }
    );
  } finally {
    clearTimeout(timer);
  }

  const data = await response.json().catch(() => ({}));

  if (response.status === 401 || response.status === 403) {
    throw new CodeExecutionError(
      "Code execution sandbox authentication failed. Check JUDGE0_API_KEY or JUDGE0_AUTH_TOKEN in backend/.env.",
      { statusCode: 502, code: "SANDBOX_AUTH_FAILED" }
    );
  }

  if (response.status === 429) {
    throw new CodeExecutionError(
      "Code execution sandbox rate limit exceeded. Wait a moment and try again, or configure a dedicated JUDGE0_API_URL.",
      { statusCode: 429, code: "SANDBOX_RATE_LIMIT" }
    );
  }

  if (!response.ok) {
    throw new CodeExecutionError(
      data?.error ||
      data?.message ||
      `Sandbox execution failed (HTTP ${response.status}).`,
      { statusCode: 502, code: "SANDBOX_HTTP_ERROR" }
    );
  }

  const stdout = normalizeProgramOutput(decodeBase64(data.stdout));
  const stderr = decodeBase64(data.stderr).trim();
  const compileOutput = decodeBase64(data.compile_output).trim();
  const statusId = Number(data?.status?.id || 0);
  const statusDescription = String(data?.status?.description || "Unknown");

  return {
    language: normalizeLanguage(language),
    languageId,
    statusId,
    statusDescription,
    stdout,
    stderr,
    compileOutput,
    time: data.time || null,
    memory: data.memory || null,
  };
}

/**
 * Runs candidate code against test cases inside the external sandbox.
 * Stops early on compilation errors so compiler diagnostics are shown immediately.
 */
async function evaluateCodingSubmission({
  code,
  language,
  testCases = [],
  includeHiddenDetails = false,
  sandboxRunner = executeInExternalSandbox,
}) {
  if (!Array.isArray(testCases) || testCases.length === 0) {
    throw new CodeExecutionError("No test cases provided for evaluation.", {
      statusCode: 400,
      code: "NO_TEST_CASES",
    });
  }

  const results = [];
  let compilationError;
  let passedCount = 0;

  for (let i = 0; i < testCases.length; i += 1) {
    const tc = testCases[i];
    const expected = normalizeProgramOutput(tc.expectedOutput);
    const run = await sandboxRunner({
      code,
      language,
      stdin: tc.input,
      expectedOutput: expected,
    });

    if (run.statusId === 6 || run.compileOutput) {
      compilationError =
        run.compileOutput || run.stderr || run.statusDescription;
      results.push({
        testCaseIndex: i + 1,
        isHidden: Boolean(tc.isHidden),
        input: tc.isHidden && !includeHiddenDetails ? "[Hidden]" : tc.input,
        expectedOutput:
          tc.isHidden && !includeHiddenDetails ? "[Hidden]" : expected,
        actualOutput: "",
        passed: false,
        statusId: run.statusId || 6,
        statusDescription: run.statusDescription || "Compilation Error",
        stderr: run.stderr,
        compileOutput: compilationError,
        time: run.time,
        memory: run.memory,
      });

      return {
        language: normalizeLanguage(language),
        passed: false,
        passedCount: 0,
        totalCount: testCases.length,
        score: 0,
        executionStatus: "Compilation Error",
        compilationError,
        sampleOutput: "",
        results,
      };
    }

    const actual = normalizeProgramOutput(run.stdout);
    const isAccepted =
      run.statusId === 3 ||
      (run.statusId <= 4 && !run.stderr && actual === expected);

    if (isAccepted) {
      passedCount += 1;
    }

    results.push({
      testCaseIndex: i + 1,
      isHidden: Boolean(tc.isHidden),
      input: tc.isHidden && !includeHiddenDetails ? "[Hidden]" : tc.input,
      expectedOutput:
        tc.isHidden && !includeHiddenDetails ? "[Hidden]" : expected,
      actualOutput:
        tc.isHidden && !includeHiddenDetails && !isAccepted
          ? "[Hidden output mismatch]"
          : actual,
      passed: isAccepted,
      statusId: run.statusId,
      statusDescription: isAccepted
        ? "Accepted"
        : run.statusDescription || "Wrong Answer",
      stderr: run.stderr,
      compileOutput: "",
      time: run.time,
      memory: run.memory,
    });
  }

  const totalCount = testCases.length;
  const score = Math.round((passedCount / totalCount) * 100);
  const allPassed = passedCount === totalCount;

  const firstFailure = results.find((r) => !r.passed);
  const executionStatus = allPassed
    ? "Accepted"
    : firstFailure?.stderr
      ? firstFailure.statusDescription || "Runtime Error"
      : firstFailure?.statusDescription || "Wrong Answer";

  const primarySampleResult =
    results.find((r) => !r.isHidden) || results[0] || null;

  return {
    language: normalizeLanguage(language),
    passed: allPassed,
    passedCount,
    totalCount,
    score,
    executionStatus,
    compilationError: "",
    sampleOutput: primarySampleResult ? primarySampleResult.actualOutput || "" : "",
    results,
  };
}

module.exports = {
  CodeExecutionError,
  FALLBACK_LANGUAGE_IDS,
  normalizeProgramOutput,
  resolveJudge0LanguageId,
  executeInExternalSandbox,
  evaluateCodingSubmission,
};

