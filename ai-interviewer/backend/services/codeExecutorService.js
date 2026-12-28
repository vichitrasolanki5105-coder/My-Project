const { normalizeLanguage } = require("../data/codingQuestions");

const DEFAULT_JUDGE0_URL = "https://ce.judge0.com";

// Resource limits enforced inside the isolated Judge0 sandbox container
const DEFAULT_CPU_TIME_LIMIT_S = Math.min(
  Math.max(Number(process.env.SANDBOX_CPU_TIME_LIMIT_S) || 5, 1),
  15
);
const DEFAULT_WALL_TIME_LIMIT_S = Math.min(
  Math.max(Number(process.env.SANDBOX_WALL_TIME_LIMIT_S) || 10, 2),
  20
);
const DEFAULT_MEMORY_LIMIT_KB = Math.min(
  Math.max(Number(process.env.SANDBOX_MEMORY_LIMIT_KB) || 128000, 32000),
  256000
);

// HTTP & Async Polling settings (bounded — never infinite)
const HTTP_TIMEOUT_MS = Math.min(
  Math.max(Number(process.env.JUDGE0_HTTP_TIMEOUT_MS) || 15000, 5000),
  45000
);
const POLL_MAX_WAIT_MS = Math.min(
  Math.max(Number(process.env.JUDGE0_POLL_MAX_WAIT_MS) || 45000, 10000),
  90000
);
const MAX_TRANSIENT_RETRIES = 2;
const INITIAL_BACKOFF_MS = 350;

// In-process controlled concurrency queue for multi-user protection
const MAX_CONCURRENT_JOBS = Math.min(
  Math.max(Number(process.env.SANDBOX_MAX_CONCURRENCY) || 2, 1),
  10
);

// Fallback Judge0 CE language IDs (JavaScript Node.js, Python 3, Java OpenJDK, C++ GCC)
const FALLBACK_LANGUAGE_IDS = {
  javascript: 63,
  python: 71,
  java: 62,
  cpp: 54,
};

const TRANSIENT_HTTP_STATUSES = new Set([429, 502, 503, 504]);
const BATCH_FIELDS =
  "token,stdout,stderr,compile_output,message,status,time,memory";

let cachedLanguageMap = null;
let cachedLanguageMapAt = 0;

// FIFO semaphore queue preventing concurrent users from flooding Judge0
let activeJobs = 0;
const pendingJobWaiters = [];

async function withExecutionQueue(taskFn) {
  if (activeJobs >= MAX_CONCURRENT_JOBS) {
    await new Promise((resolve) => pendingJobWaiters.push(resolve));
  }
  activeJobs += 1;
  try {
    return await taskFn();
  } finally {
    activeJobs -= 1;
    const next = pendingJobWaiters.shift();
    if (next) next();
  }
}

class CodeExecutionError extends Error {
  constructor(
    message,
    { statusCode = 502, code = "CODE_EXECUTION_ERROR", provider = "judge0" } = {}
  ) {
    super(message);
    this.name = "CodeExecutionError";
    this.statusCode = statusCode;
    this.code = code;
    this.provider = provider;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
      // Ignore malformed URL host header
    }
  }

  if (authToken) {
    headers["X-Auth-Token"] = authToken;
  }

  return { baseUrl, headers, hasAuth: Boolean(apiKey || authToken) };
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

function isLikelyHtml(text) {
  return /^\s*<!doctype\s+html|^\s*<html/i.test(String(text || ""));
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

function parseRetryAfterMs(response) {
  const raw = response?.headers?.get?.("retry-after");
  if (!raw) return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 10000);
  }
  return null;
}

/**
 * Bounded HTTP fetch with exponential backoff for transient 429/502/503/504 and network errors.
 * Never retries on AbortError (timeout) and never retries indefinitely.
 */
async function fetchWithRetry(
  url,
  options,
  { timeoutMs = HTTP_TIMEOUT_MS, maxRetries = MAX_TRANSIENT_RETRIES } = {}
) {
  let lastError = null;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });

      if (TRANSIENT_HTTP_STATUSES.has(response.status) && attempt < maxRetries) {
        const retryAfterMs = parseRetryAfterMs(response);
        const backoff =
          retryAfterMs ?? INITIAL_BACKOFF_MS * Math.pow(2, attempt);
        await sleep(Math.min(backoff, 5000));
        continue;
      }
      return response;
    } catch (err) {
      lastError = err;
      if (err?.name === "AbortError" || err?.name === "TimeoutError") {
        throw err;
      }
      if (attempt < maxRetries) {
        await sleep(INITIAL_BACKOFF_MS * Math.pow(2, attempt));
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError || new Error("Network connection failed.");
}

async function parseJsonSafely(response) {
  const rawText = await response.text().catch(() => "");
  if (!rawText.trim()) {
    return { ok: false, data: {}, rawText: "" };
  }
  try {
    return { ok: true, data: JSON.parse(rawText), rawText };
  } catch {
    return {
      ok: false,
      data: {},
      rawText: isLikelyHtml(rawText)
        ? "Judge0 returned an HTML error page instead of JSON."
        : rawText.slice(0, 240),
    };
  }
}

function throwForJudge0HttpError(response, data, baseUrl) {
  if (response.status === 401 || response.status === 403) {
    throw new CodeExecutionError(
      "Judge0 authentication failed. Verify JUDGE0_AUTH_TOKEN or JUDGE0_API_KEY in backend/.env.",
      { statusCode: 502, code: "SANDBOX_AUTH_FAILED", provider: "judge0" }
    );
  }
  if (response.status === 429) {
    throw new CodeExecutionError(
      "Judge0 rate limit exceeded. Configure a dedicated self-hosted JUDGE0_API_URL or wait before retrying.",
      { statusCode: 429, code: "SANDBOX_RATE_LIMIT", provider: "judge0" }
    );
  }
  if (response.status === 502 || response.status === 503 || response.status === 504) {
    throw new CodeExecutionError(
      `Judge0 execution service (${baseUrl}) is currently unavailable (HTTP ${response.status}). Start your self-hosted Judge0 service or verify JUDGE0_API_URL in backend/.env.`,
      { statusCode: 503, code: "SANDBOX_UNAVAILABLE", provider: "judge0" }
    );
  }
  const message =
    data?.error ||
    data?.message ||
    `Judge0 returned an unexpected error (HTTP ${response.status}).`;
  throw new CodeExecutionError(message, {
    statusCode: 502,
    code: "SANDBOX_HTTP_ERROR",
    provider: "judge0",
  });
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
  try {
    const res = await fetchWithRetry(
      `${baseUrl}/languages`,
      { method: "GET", headers },
      { timeoutMs: 5000, maxRetries: 0 }
    );
    if (!res.ok) return FALLBACK_LANGUAGE_IDS[lang];

    const parsed = await parseJsonSafely(res);
    if (!parsed.ok || !Array.isArray(parsed.data)) {
      return FALLBACK_LANGUAGE_IDS[lang];
    }

    const list = parsed.data;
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
  }
}

function buildSubmissionPayload({ code, languageId, stdin = "", expectedOutput }) {
  const payload = {
    source_code: encodeBase64(code),
    language_id: languageId,
    stdin: encodeBase64(stdin),
    cpu_time_limit: DEFAULT_CPU_TIME_LIMIT_S,
    wall_time_limit: DEFAULT_WALL_TIME_LIMIT_S,
    memory_limit: DEFAULT_MEMORY_LIMIT_KB,
  };
  if (expectedOutput !== undefined) {
    payload.expected_output = encodeBase64(
      normalizeProgramOutput(expectedOutput)
    );
  }
  return payload;
}

function mapJudge0SubmissionResult(data, language, languageId) {
  const stdout = normalizeProgramOutput(decodeBase64(data?.stdout));
  const stderr = decodeBase64(data?.stderr).trim();
  const compileOutput = decodeBase64(data?.compile_output).trim();
  const statusId = Number(data?.status?.id || 0);
  const statusDescription = String(data?.status?.description || "Unknown");

  return {
    provider: "judge0",
    language: normalizeLanguage(language),
    languageId,
    statusId,
    statusDescription,
    stdout,
    stderr,
    compileOutput,
    time: data?.time ?? null,
    memory: data?.memory ?? null,
  };
}

/**
 * Polls Judge0 asynchronous submission tokens until none are In Queue (1) or Processing (2).
 */
async function pollBatchTokens(tokens, { maxWaitMs = POLL_MAX_WAIT_MS } = {}) {
  const { baseUrl, headers } = getExecutorConfig();
  const deadline = Date.now() + maxWaitMs;
  const latestByToken = new Map();
  let delayMs = 300;

  while (Date.now() < deadline) {
    const pendingTokens = tokens.filter((t) => {
      const existing = latestByToken.get(t);
      const id = Number(existing?.status?.id || 0);
      return !existing || id === 1 || id === 2;
    });

    if (pendingTokens.length === 0) {
      return tokens.map((t) => latestByToken.get(t));
    }

    const query = encodeURIComponent(pendingTokens.join(","));
    let res;
    try {
      res = await fetchWithRetry(
        `${baseUrl}/submissions/batch?tokens=${query}&base64_encoded=true&fields=${BATCH_FIELDS}`,
        { method: "GET", headers },
        { timeoutMs: HTTP_TIMEOUT_MS, maxRetries: MAX_TRANSIENT_RETRIES }
      );
    } catch (err) {
      if (err?.name === "AbortError" || err?.name === "TimeoutError") {
        throw new CodeExecutionError(
          "Timed out while polling Judge0 for batch execution results.",
          { statusCode: 504, code: "SANDBOX_TIMEOUT", provider: "judge0" }
        );
      }
      throw new CodeExecutionError(
        `Network connection failed while polling Judge0 (${baseUrl}).`,
        { statusCode: 502, code: "SANDBOX_UNREACHABLE", provider: "judge0" }
      );
    }

    const parsed = await parseJsonSafely(res);
    if (!res.ok) {
      throwForJudge0HttpError(res, parsed.data, baseUrl);
    }
    if (!parsed.ok || !Array.isArray(parsed.data?.submissions)) {
      throw new CodeExecutionError(
        "Judge0 returned an invalid batch polling response.",
        { statusCode: 502, code: "SANDBOX_INVALID_RESPONSE", provider: "judge0" }
      );
    }

    for (const item of parsed.data.submissions) {
      if (item?.token) {
        latestByToken.set(item.token, item);
      }
    }

    const stillPending = tokens.some((t) => {
      const id = Number(latestByToken.get(t)?.status?.id || 0);
      return id === 0 || id === 1 || id === 2;
    });
    if (!stillPending) {
      return tokens.map((t) => latestByToken.get(t));
    }

    await sleep(delayMs);
    delayMs = Math.min(Math.round(delayMs * 1.45), 1200);
  }

  throw new CodeExecutionError(
    `Execution timed out after ${Math.round(
      maxWaitMs / 1000
    )}s waiting in Judge0 queue. Check for infinite loops or verify Judge0 worker capacity.`,
    { statusCode: 504, code: "SANDBOX_TIMEOUT", provider: "judge0" }
  );
}

/**
 * Executes a single submission on the isolated Judge0 CE service.
 * Uses asynchronous submit + poll when a token is returned, or immediate result
 * when Judge0 returns status inline (e.g. wait=true compatibility).
 */
async function executeInExternalSandbox({
  code,
  language,
  stdin = "",
  expectedOutput,
  timeoutMs = HTTP_TIMEOUT_MS,
}) {
  const sourceCode = String(code || "");
  if (!sourceCode.trim()) {
    throw new CodeExecutionError("Code cannot be empty.", {
      statusCode: 400,
      code: "EMPTY_CODE",
    });
  }

  return withExecutionQueue(async () => {
    const languageId = await resolveJudge0LanguageId(language);
    const { baseUrl, headers } = getExecutorConfig();
    const payload = buildSubmissionPayload({
      code: sourceCode,
      languageId,
      stdin,
      expectedOutput,
    });

    let response;
    try {
      response = await fetchWithRetry(
        `${baseUrl}/submissions?base64_encoded=true&wait=true`,
        {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        },
        { timeoutMs, maxRetries: MAX_TRANSIENT_RETRIES }
      );
    } catch (err) {
      if (err?.name === "AbortError" || err?.name === "TimeoutError") {
        throw new CodeExecutionError(
          `Request to Judge0 execution service timed out after ${Math.round(
            timeoutMs / 1000
          )}s.`,
          { statusCode: 504, code: "SANDBOX_TIMEOUT", provider: "judge0" }
        );
      }
      throw new CodeExecutionError(
        `Unable to reach Judge0 execution service (${baseUrl}). Ensure your self-hosted Judge0 Docker service is running or configure JUDGE0_API_URL in backend/.env.`,
        { statusCode: 503, code: "SANDBOX_UNREACHABLE", provider: "judge0" }
      );
    }

    const parsed = await parseJsonSafely(response);
    if (!response.ok) {
      throwForJudge0HttpError(response, parsed.data, baseUrl);
    }
    if (!parsed.ok || typeof parsed.data !== "object") {
      throw new CodeExecutionError(
        "Judge0 returned an invalid API response.",
        { statusCode: 502, code: "SANDBOX_INVALID_RESPONSE", provider: "judge0" }
      );
    }

    let data = parsed.data;
    const statusId = Number(data?.status?.id || 0);
    if (data?.token && (statusId === 0 || statusId === 1 || statusId === 2)) {
      const [polled] = await pollBatchTokens([data.token]);
      data = polled || data;
    }

    return mapJudge0SubmissionResult(data, language, languageId);
  });
}

/**
 * Submits multiple test cases to Judge0 CE in ONE official asynchronous batch request
 * (`POST /submissions/batch`) and polls `GET /submissions/batch` until completion.
 * Candidate code NEVER executes inside the main Express backend process.
 */
async function executeBatchInJudge0({ code, language, testCases = [] }) {
  const sourceCode = String(code || "");
  if (!sourceCode.trim()) {
    throw new CodeExecutionError("Code cannot be empty.", {
      statusCode: 400,
      code: "EMPTY_CODE",
    });
  }

  return withExecutionQueue(async () => {
    const languageId = await resolveJudge0LanguageId(language);
    const { baseUrl, headers } = getExecutorConfig();

    const submissions = testCases.map((tc) =>
      buildSubmissionPayload({
        code: sourceCode,
        languageId,
        stdin: String(tc.input ?? ""),
        expectedOutput: normalizeProgramOutput(tc.expectedOutput),
      })
    );

    let response;
    try {
      response = await fetchWithRetry(
        `${baseUrl}/submissions/batch?base64_encoded=true`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ submissions }),
        },
        { timeoutMs: HTTP_TIMEOUT_MS, maxRetries: MAX_TRANSIENT_RETRIES }
      );
    } catch (err) {
      if (err?.name === "AbortError" || err?.name === "TimeoutError") {
        throw new CodeExecutionError(
          `Batch submission to Judge0 timed out after ${Math.round(
            HTTP_TIMEOUT_MS / 1000
          )}s.`,
          { statusCode: 504, code: "SANDBOX_TIMEOUT", provider: "judge0" }
        );
      }
      throw new CodeExecutionError(
        `Unable to reach Judge0 execution service (${baseUrl}). Ensure your self-hosted Judge0 Docker service is running or configure JUDGE0_API_URL in backend/.env.`,
        { statusCode: 503, code: "SANDBOX_UNREACHABLE", provider: "judge0" }
      );
    }

    const parsed = await parseJsonSafely(response);
    if (!response.ok) {
      throwForJudge0HttpError(response, parsed.data, baseUrl);
    }

    // Standard Judge0 CE batch POST returns [{ token: "..." }, ...]
    const createdList = Array.isArray(parsed.data)
      ? parsed.data
      : Array.isArray(parsed.data?.submissions)
      ? parsed.data.submissions
      : null;

    if (!createdList || createdList.length !== testCases.length) {
      throw new CodeExecutionError(
        "Judge0 returned an invalid batch submission response.",
        { statusCode: 502, code: "SANDBOX_INVALID_RESPONSE", provider: "judge0" }
      );
    }

    const hasInlineResults = createdList.every(
      (item) => item && Number(item?.status?.id || 0) >= 3
    );

    const finalItems = hasInlineResults
      ? createdList
      : await pollBatchTokens(createdList.map((item) => item.token));

    return finalItems.map((item) =>
      mapJudge0SubmissionResult(item, language, languageId)
    );
  });
}

function buildCaseResult({ tc, index, run, expected, includeHiddenDetails }) {
  const actual = normalizeProgramOutput(run.stdout);
  const isTle = run.statusId === 5;
  const isCompileError = run.statusId === 6 || Boolean(run.compileOutput);
  const hasRuntimeError =
    !isTle &&
    !isCompileError &&
    (run.statusId >= 7 || (Boolean(run.stderr) && actual !== expected));
  const isAccepted =
    !isTle && !isCompileError && !hasRuntimeError && actual === expected;

  return {
    testCaseIndex: index + 1,
    isHidden: Boolean(tc.isHidden),
    input: tc.isHidden && !includeHiddenDetails ? "[Hidden]" : tc.input,
    expectedOutput:
      tc.isHidden && !includeHiddenDetails ? "[Hidden]" : expected,
    actualOutput:
      tc.isHidden && !includeHiddenDetails && !isAccepted
        ? isTle
          ? "Time Limit Exceeded"
          : isCompileError
          ? ""
          : "[Hidden output mismatch]"
        : actual,
    passed: isAccepted,
    statusId: isAccepted
      ? 3
      : isCompileError
      ? 6
      : isTle
      ? 5
      : hasRuntimeError
      ? run.statusId
      : 4,
    statusDescription: isAccepted
      ? "Accepted"
      : isCompileError
      ? "Compilation Error"
      : isTle
      ? "Time Limit Exceeded"
      : hasRuntimeError
      ? run.statusDescription || "Runtime Error"
      : "Wrong Answer",
    stderr:
      isTle && !run.stderr
        ? "Program execution exceeded the sandbox CPU/wall time limit."
        : run.stderr || "",
    compileOutput: isCompileError
      ? run.compileOutput || run.stderr || run.statusDescription
      : "",
    time: run.time ?? null,
    memory: run.memory ?? null,
  };
}

/**
 * Evaluates candidate code against test cases inside the isolated Judge0 CE service.
 * Uses ONE official Judge0 batch request (`POST /submissions/batch` + async polling)
 * when using the default executor, or calls injected `sandboxRunner` for tests.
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

  const normLang = normalizeLanguage(language);
  let runs;

  if (sandboxRunner === executeInExternalSandbox) {
    runs = await executeBatchInJudge0({ code, language, testCases });
  } else {
    runs = [];
    for (let i = 0; i < testCases.length; i += 1) {
      const tc = testCases[i];
      const expected = normalizeProgramOutput(tc.expectedOutput);
      const run = await sandboxRunner({
        code,
        language,
        stdin: tc.input,
        expectedOutput: expected,
      });
      runs.push(run);
      if (run.statusId === 6 || run.compileOutput) {
        break;
      }
    }
  }

  const results = [];
  let compilationError = "";

  for (let i = 0; i < runs.length; i += 1) {
    const tc = testCases[i];
    const expected = normalizeProgramOutput(tc.expectedOutput);
    const run = runs[i];
    const caseResult = buildCaseResult({
      tc,
      index: i,
      run,
      expected,
      includeHiddenDetails,
    });
    if (caseResult.statusId === 6 && !compilationError) {
      compilationError = caseResult.compileOutput;
    }
    results.push(caseResult);
    if (caseResult.statusId === 6 && sandboxRunner !== executeInExternalSandbox) {
      break;
    }
  }

  if (compilationError) {
    return {
      language: normLang,
      passed: false,
      passedCount: 0,
      totalCount: testCases.length,
      score: 0,
      executionStatus: "Compilation Error",
      compilationError,
      sampleOutput: "",
      results: results.map((r) => ({
        ...r,
        passed: false,
        statusId: 6,
        statusDescription: "Compilation Error",
        compileOutput: compilationError,
      })),
    };
  }

  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = testCases.length;
  const score = Math.round((passedCount / totalCount) * 100);
  const allPassed = passedCount === totalCount;

  const firstFailure = results.find((r) => !r.passed);
  const executionStatus = allPassed
    ? "Accepted"
    : firstFailure?.statusId === 5
    ? "Time Limit Exceeded"
    : firstFailure?.stderr
    ? firstFailure.statusDescription || "Runtime Error"
    : firstFailure?.statusDescription || "Wrong Answer";

  const primarySampleResult =
    results.find((r) => !r.isHidden) || results[0] || null;

  return {
    language: normLang,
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
  executeBatchInJudge0,
  evaluateCodingSubmission,
};
