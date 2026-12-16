const crypto = require("crypto");

const DEFAULT_ATLAS_BASE_URL = "https://cloud.mongodb.com/api/atlas/v2";
const DEFAULT_ATLAS_API_VERSION = "2023-01-01";
const DEFAULT_TIMEOUT_MS = 15000;

const PLACEHOLDER_KEYS = new Set([
  "your_atlas_public_key",
  "your_atlas_private_key",
  "your_public_key",
  "your_private_key",
]);

class AtlasApiError extends Error {
  constructor(message, { statusCode = 500, code = "ATLAS_API_ERROR", atlasErrorCode, detail } = {}) {
    super(message);
    this.name = "AtlasApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.atlasErrorCode = atlasErrorCode;
    this.detail = detail;
  }
}

function getAtlasCredentials() {
  const publicKey = String(process.env.ATLAS_PUBLIC_KEY || "").trim();
  const privateKey = String(process.env.ATLAS_PRIVATE_KEY || "").trim();

  if (
    !publicKey ||
    !privateKey ||
    PLACEHOLDER_KEYS.has(publicKey.toLowerCase()) ||
    PLACEHOLDER_KEYS.has(privateKey.toLowerCase())
  ) {
    throw new AtlasApiError(
      "ATLAS_PUBLIC_KEY or ATLAS_PRIVATE_KEY is not configured in backend/.env.",
      {
        statusCode: 500,
        code: "MISSING_ATLAS_CREDENTIALS",
      }
    );
  }

  return { publicKey, privateKey };
}

function hasAtlasCredentials() {
  try {
    getAtlasCredentials();
    return true;
  } catch {
    return false;
  }
}

function getAcceptHeader() {
  const version = String(
    process.env.ATLAS_API_VERSION || DEFAULT_ATLAS_API_VERSION
  ).trim();
  return version === "preview"
    ? "application/vnd.atlas.preview+json"
    : `application/vnd.atlas.${version}+json`;
}

function resolveDigestHash(algorithmName = "MD5") {
  const upper = String(algorithmName || "MD5").toUpperCase();
  const isSess = upper.endsWith("-SESS");
  const base = upper.replace(/-SESS$/, "");

  const hashMap = {
    MD5: "md5",
    "SHA-256": "sha256",
    "SHA-512-256": "sha512-256",
  };

  const nodeAlg = hashMap[base];
  if (!nodeAlg) {
    throw new AtlasApiError(
      `Unsupported HTTP Digest algorithm from Atlas server: ${algorithmName}`,
      { statusCode: 502, code: "UNSUPPORTED_DIGEST_ALGORITHM" }
    );
  }

  return { nodeAlg, isSess, headerAlg: upper };
}

function hashValue(nodeAlg, input) {
  return crypto.createHash(nodeAlg).update(input, "utf8").digest("hex");
}

function parseDigestChallenge(wwwAuthenticateHeader) {
  if (!wwwAuthenticateHeader || !/^Digest\s+/i.test(wwwAuthenticateHeader)) {
    return null;
  }

  const rawParams = wwwAuthenticateHeader.replace(/^Digest\s+/i, "");
  const params = {};
  const pairRegex = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|([^,\s]+))/g;
  let match;

  while ((match = pairRegex.exec(rawParams)) !== null) {
    const key = match[1].toLowerCase();
    params[key] = match[2] !== undefined ? match[2] : match[3];
  }

  if (!params.realm || !params.nonce) {
    return null;
  }

  return params;
}

function escapeQuoted(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function buildDigestAuthHeader({
  publicKey,
  privateKey,
  method,
  requestUri,
  challenge,
  nc = "00000001",
  cnonce = crypto.randomBytes(8).toString("hex"),
}) {
  const { nodeAlg, isSess, headerAlg } = resolveDigestHash(
    challenge.algorithm || "MD5"
  );

  let ha1 = hashValue(
    nodeAlg,
    `${publicKey}:${challenge.realm}:${privateKey}`
  );
  if (isSess) {
    ha1 = hashValue(nodeAlg, `${ha1}:${challenge.nonce}:${cnonce}`);
  }

  const ha2 = hashValue(nodeAlg, `${method.toUpperCase()}:${requestUri}`);

  const qopTokens = String(challenge.qop || "")
    .split(",")
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);

  let qopValue = "";
  let responseDigest = "";

  if (qopTokens.includes("auth")) {
    qopValue = "auth";
    responseDigest = hashValue(
      nodeAlg,
      `${ha1}:${challenge.nonce}:${nc}:${cnonce}:${qopValue}:${ha2}`
    );
  } else if (qopTokens.length === 0) {
    responseDigest = hashValue(nodeAlg, `${ha1}:${challenge.nonce}:${ha2}`);
  } else {
    throw new AtlasApiError(
      `Unsupported HTTP Digest qop options from server: ${challenge.qop}`,
      { statusCode: 502, code: "UNSUPPORTED_DIGEST_QOP" }
    );
  }

  const headerParts = [
    `username="${escapeQuoted(publicKey)}"`,
    `realm="${escapeQuoted(challenge.realm)}"`,
    `nonce="${escapeQuoted(challenge.nonce)}"`,
    `uri="${escapeQuoted(requestUri)}"`,
    `algorithm=${headerAlg}`,
    `response="${responseDigest}"`,
  ];

  if (qopValue) {
    headerParts.push(`qop=${qopValue}`);
    headerParts.push(`nc=${nc}`);
    headerParts.push(`cnonce="${escapeQuoted(cnonce)}"`);
  }

  if (challenge.opaque) {
    headerParts.push(`opaque="${escapeQuoted(challenge.opaque)}"`);
  }

  return `Digest ${headerParts.join(", ")}`;
}

async function parseJsonSafe(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

/**
 * Sends an authenticated MongoDB Atlas Administration API request using HTTP Digest Authentication.
 * Never logs or exposes ATLAS_PUBLIC_KEY or ATLAS_PRIVATE_KEY.
 */
async function atlasRequest(
  endpointPath = "/",
  { method = "GET", body, query, baseUrl = DEFAULT_ATLAS_BASE_URL, timeoutMs = DEFAULT_TIMEOUT_MS } = {}
) {
  const { publicKey, privateKey } = getAtlasCredentials();
  const normalizedBase = String(baseUrl || DEFAULT_ATLAS_BASE_URL).replace(/\/+$/, "");
  const normalizedPath = endpointPath.startsWith("/") ? endpointPath : `/${endpointPath}`;
  const url = new URL(`${normalizedBase}${normalizedPath}`);

  if (query && typeof query === "object") {
    for (const [key, val] of Object.entries(query)) {
      if (val !== undefined && val !== null) {
        url.searchParams.set(key, String(val));
      }
    }
  }

  const requestUri = `${url.pathname}${url.search}`;
  const upperMethod = String(method || "GET").toUpperCase();
  const baseHeaders = {
    Accept: getAcceptHeader(),
  };

  let serializedBody;
  if (body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD") {
    baseHeaders["Content-Type"] = "application/json";
    serializedBody = typeof body === "string" ? body : JSON.stringify(body);
  }

  const executeFetch = async (headers) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url.toString(), {
        method: upperMethod,
        headers,
        body: serializedBody,
        signal: controller.signal,
      });
    } catch (err) {
      if (err?.name === "AbortError") {
        throw new AtlasApiError(
          `MongoDB Atlas API request timed out after ${timeoutMs}ms.`,
          { statusCode: 504, code: "ATLAS_API_TIMEOUT" }
        );
      }
      throw new AtlasApiError(
        `Network error reaching MongoDB Atlas API: ${err?.message || "Unknown error"}`,
        { statusCode: 502, code: "ATLAS_API_NETWORK_ERROR" }
      );
    } finally {
      clearTimeout(timer);
    }
  };

  // Step 1: Probe endpoint to obtain HTTP Digest WWW-Authenticate challenge
  const challengeRes = await executeFetch(baseHeaders);
  if (challengeRes.status !== 401) {
    const payload = await parseJsonSafe(challengeRes);
    if (!challengeRes.ok) {
      throw new AtlasApiError(
        payload?.detail || payload?.reason || `Atlas API error (${challengeRes.status})`,
        {
          statusCode: challengeRes.status,
          code: "ATLAS_API_REQUEST_FAILED",
          atlasErrorCode: payload?.errorCode,
          detail: payload?.detail,
        }
      );
    }
    return payload;
  }

  const wwwAuth = challengeRes.headers.get("www-authenticate");
  const challenge = parseDigestChallenge(wwwAuth);
  if (!challenge) {
    throw new AtlasApiError(
      "Atlas API did not return a valid HTTP Digest authentication challenge.",
      { statusCode: 502, code: "MISSING_DIGEST_CHALLENGE" }
    );
  }

  // Step 2: Retry with computed HTTP Digest Authorization header
  const authorization = buildDigestAuthHeader({
    publicKey,
    privateKey,
    method: upperMethod,
    requestUri,
    challenge,
  });

  const authRes = await executeFetch({
    ...baseHeaders,
    Authorization: authorization,
  });
  const payload = await parseJsonSafe(authRes);

  if (authRes.status === 401) {
    throw new AtlasApiError(
      payload?.detail ||
        "MongoDB Atlas API authentication failed (401). Verify ATLAS_PUBLIC_KEY, ATLAS_PRIVATE_KEY, and the API key's Atlas API Access List.",
      {
        statusCode: 401,
        code: "ATLAS_AUTH_FAILED",
        atlasErrorCode: payload?.errorCode,
        detail: payload?.detail,
      }
    );
  }

  if (authRes.status === 403) {
    throw new AtlasApiError(
      payload?.detail ||
        "MongoDB Atlas API access forbidden (403). Your API key lacks the required Organization/Project role for this endpoint.",
      {
        statusCode: 403,
        code: "ATLAS_FORBIDDEN",
        atlasErrorCode: payload?.errorCode,
        detail: payload?.detail,
      }
    );
  }

  if (!authRes.ok) {
    throw new AtlasApiError(
      payload?.detail || payload?.reason || `Atlas API request failed (${authRes.status})`,
      {
        statusCode: authRes.status,
        code: "ATLAS_API_REQUEST_FAILED",
        atlasErrorCode: payload?.errorCode,
        detail: payload?.detail,
      }
    );
  }

  return payload;
}

async function getAtlasRoot(options) {
  return atlasRequest("/", { method: "GET", ...options });
}

async function listAtlasOrgs(options) {
  return atlasRequest("/orgs", { method: "GET", ...options });
}

async function listAtlasGroups(options) {
  return atlasRequest("/groups", { method: "GET", ...options });
}

async function getAtlasGroup(groupId, options) {
  if (!groupId) {
    throw new AtlasApiError("Atlas groupId (project ID) is required.", {
      statusCode: 400,
      code: "MISSING_GROUP_ID",
    });
  }
  return atlasRequest(`/groups/${encodeURIComponent(groupId)}`, {
    method: "GET",
    ...options,
  });
}

async function listGroupClusters(groupId, options) {
  if (!groupId) {
    throw new AtlasApiError("Atlas groupId (project ID) is required.", {
      statusCode: 400,
      code: "MISSING_GROUP_ID",
    });
  }
  return atlasRequest(`/groups/${encodeURIComponent(groupId)}/clusters`, {
    method: "GET",
    ...options,
  });
}

async function listGroupAccessList(groupId, options) {
  if (!groupId) {
    throw new AtlasApiError("Atlas groupId (project ID) is required.", {
      statusCode: 400,
      code: "MISSING_GROUP_ID",
    });
  }
  return atlasRequest(`/groups/${encodeURIComponent(groupId)}/accessList`, {
    method: "GET",
    ...options,
  });
}

module.exports = {
  AtlasApiError,
  hasAtlasCredentials,
  atlasRequest,
  getAtlasRoot,
  listAtlasOrgs,
  listAtlasGroups,
  getAtlasGroup,
  listGroupClusters,
  listGroupAccessList,
  _internals: {
    parseDigestChallenge,
    buildDigestAuthHeader,
    getAcceptHeader,
  },
};
