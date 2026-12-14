const dns = require("dns");
const mongoose = require("mongoose");

const MAX_RETRY_ATTEMPTS = 3;
const BASE_RETRY_DELAY_MS = 5000;

let reconnectTimer = null;
let retryAttempt = 0;
let connectPromise = null;
let hasConnectedOnce = false;
let dnsFallbackApplied = false;
let listenersRegistered = false;
let lastErrorMessage = "";

/**
 * Redacts username/password from a MongoDB URI before logging.
 */
function redactMongoUri(uri) {
  if (!uri) return "";
  return String(uri).replace(
    /(mongodb(?:\+srv)?:\/\/)([^:@/]+)(?::([^@/]*))?@/i,
    "$1<redacted>@"
  );
}

/**
 * Prefers IPv4 to avoid broken IPv6 routes on mobile hotspots/Wi-Fi,
 * and applies public DNS fallback if local DNS blocks MongoDB SRV queries.
 */
function configureDnsResilience(forcePublicDns = false) {
  if (typeof dns.setDefaultResultOrder === "function") {
    dns.setDefaultResultOrder("ipv4first");
  }

  if (forcePublicDns && !dnsFallbackApplied) {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
    dnsFallbackApplied = true;
    console.log(
      "[MongoDB] Applied public DNS fallback (8.8.8.8, 1.1.1.1) for SRV resolution."
    );
  }
}

/**
 * Logs exact MongoDB error details (name, code, message, and shard-level topology errors)
 * without hiding the root cause.
 */
function logMongoError(prefix, error) {
  const code = error?.code ?? error?.errorResponse?.code ?? "N/A";
  const name = error?.name || "Error";
  const message = error?.message || "Unknown error";
  lastErrorMessage = message;

  console.error(`${prefix} [${name} | code: ${code}]: ${message}`);

  if (error?.reason?.servers) {
    for (const [host, desc] of error.reason.servers) {
      if (desc?.error) {
        const shardCode = desc.error.code ?? "N/A";
        console.error(
          `  -> Shard ${host} [${desc.error.name || "Error"} | code: ${shardCode}]: ${desc.error.message}`
        );
      }
    }
  }
}

function isNonTransientError(error) {
  const msg = String(error?.message || "");
  if (
    /Authentication failed|bad auth|auth failed|Invalid scheme|MONGO_URI is missing/i.test(
      msg
    )
  ) {
    return true;
  }

  // Atlas rejects un-whitelisted IPs or paused clusters with SSL alert 80 (tlsv1 alert internal error)
  if (/whitelist|tlsv1 alert internal error|SSL alert number 80/i.test(msg)) {
    return true;
  }

  if (error?.reason?.servers) {
    for (const [, desc] of error.reason.servers) {
      const shardMsg = String(desc?.error?.message || "");
      if (/tlsv1 alert internal error|SSL alert number 80/i.test(shardMsg)) {
        return true;
      }
    }
  }

  return false;
}

function scheduleReconnect(lastError) {
  if (reconnectTimer || mongoose.connection.readyState === 1 || connectPromise) {
    return;
  }

  if (isNonTransientError(lastError)) {
    console.error(
      "[MongoDB] Stopped background retries: Atlas rejected the connection (IP not whitelisted, cluster paused, or invalid credentials)."
    );
    return;
  }

  if (retryAttempt >= MAX_RETRY_ATTEMPTS) {
    console.error(
      `[MongoDB] Stopped background retries after ${MAX_RETRY_ATTEMPTS} failed attempts.`
    );
    return;
  }

  retryAttempt += 1;
  const delayMs = BASE_RETRY_DELAY_MS * retryAttempt;

  console.log(
    `[MongoDB] Retrying connection (${retryAttempt}/${MAX_RETRY_ATTEMPTS}) in ${
      delayMs / 1000
    }s...`
  );

  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connectDB();
  }, delayMs);
}

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on("connected", () => {
    hasConnectedOnce = true;
    retryAttempt = 0;
    lastErrorMessage = "";
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    const dbName = mongoose.connection.db?.databaseName || "unknown";
    console.log(`MongoDB Connected Successfully! Database: ${dbName}`);
  });

  mongoose.connection.on("reconnected", () => {
    retryAttempt = 0;
    lastErrorMessage = "";
    console.log("MongoDB Reconnected Successfully!");
  });

  mongoose.connection.on("disconnected", () => {
    // Only auto-reconnect on unexpected runtime disconnects after a working connection
    if (hasConnectedOnce) {
      console.warn("[MongoDB] Connection lost. Attempting recovery...");
      scheduleReconnect();
    }
  });

  mongoose.connection.on("error", (err) => {
    if (!connectPromise) {
      logMongoError("[MongoDB Runtime Error]", err);
    }
  });
}

async function connectDB() {
  const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
  if (!uri) {
    lastErrorMessage = "MONGO_URI (or MONGODB_URI) is missing in backend/.env";
    console.error(`FATAL: ${lastErrorMessage}`);
    return false;
  }

  if (!process.env.JWT_SECRET) {
    console.warn("WARNING: JWT_SECRET is not set in backend/.env");
  }

  registerConnectionListeners();

  if (mongoose.connection.readyState === 1) {
    return true;
  }

  // Prevent multiple simultaneous mongoose.connect() calls
  if (connectPromise) {
    return connectPromise;
  }

  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  configureDnsResilience(false);

  const options = {
    dbName: "interviewai",
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    heartbeatFrequencyMS: 10000,
    maxPoolSize: 10,
    family: 4,
    tls: true,
  };

  connectPromise = mongoose
    .connect(uri, options)
    .then(() => {
      hasConnectedOnce = true;
      retryAttempt = 0;
      lastErrorMessage = "";
      connectPromise = null;
      return true;
    })
    .catch((error) => {
      connectPromise = null;
      logMongoError(
        `[MongoDB Connection Error] (${redactMongoUri(uri)})`,
        error
      );

      if (
        /querySrv|ESERVFAIL|EREFUSED|ETIMEOUT|ENOTFOUND/i.test(
          error?.message || ""
        )
      ) {
        configureDnsResilience(true);
      }

      scheduleReconnect(error);
      return false;
    });

  return connectPromise;
}

function isDBConnected() {
  return mongoose.connection.readyState === 1;
}

function getDBStatus() {
  const states = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  return states[mongoose.connection.readyState] || "unknown";
}

function getLastError() {
  return lastErrorMessage;
}

async function closeDB() {
  hasConnectedOnce = false;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}

module.exports = {
  connectDB,
  isDBConnected,
  getDBStatus,
  getLastError,
  closeDB,
  logMongoError,
};
