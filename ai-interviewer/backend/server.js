const path = require("path");
const express = require("express");
const cors = require("cors");
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });

const {
  connectDB,
  isDBConnected,
  getDBStatus,
  getLastError,
  closeDB,
} = require("./config/db");
const {
  hasAtlasCredentials,
  syncCurrentIpToAtlasAccessList,
} = require("./services/atlasService");
const authRoutes = require("./routes/authRoutes");
const oauthRoutes = require("./routes/oauthRoutes");
const interviewRoutes = require("./routes/interviewRoutes");
const resumeRoutes = require("./routes/resumeRoutes");
const codingRoutes = require("./routes/codingRoutes");
const assessmentRoutes = require("./routes/assessmentRoutes");
const practiceRoutes = require("./routes/practiceRoutes");
const leaderboardRoutes = require("./routes/leaderboardRoutes");
const roadmapRoutes = require("./routes/roadmapRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const adminRoutes = require("./routes/adminRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");

const isServerlessRuntime = Boolean(
  process.env.VERCEL || process.env.VERCEL_ENV || process.env.NOW_REGION
);

const app = express();
app.set("trust proxy", 1);

const configuredOrigins = (
  process.env.CLIENT_URL ||
  "http://localhost:5173,http://localhost:5174,http://localhost:5175"
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

const vercelOrigins = [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
]
  .filter(Boolean)
  .map((host) => `https://${String(host).trim().replace(/^https?:\/\//i, "").replace(/\/$/, "")}`);

const allowedOrigins = Array.from(new Set([...configuredOrigins, ...vercelOrigins]));

app.use(
  cors((req, callback) => {
    const requestOrigin = String(req.headers.origin || "").trim().replace(/\/$/, "");
    if (!requestOrigin) {
      return callback(null, { origin: true, credentials: true });
    }

    let isSameHost;
    try {
      const originHost = new URL(requestOrigin).host.toLowerCase();
      const forwardedHost = String(
        req.headers["x-forwarded-host"] || req.headers.host || ""
      )
        .split(",")[0]
        .trim()
        .toLowerCase();
      isSameHost = Boolean(forwardedHost && originHost === forwardedHost);
    } catch {
      isSameHost = false;
    }

    if (isSameHost || allowedOrigins.includes(requestOrigin)) {
      return callback(null, {
        origin: true,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
      });
    }

    return callback(new Error("CORS: Origin not allowed"));
  })
);

app.use(express.json({ limit: "2mb" }));

async function ensureAtlasAccessAndConnect() {
  const shouldSyncAtlasIp =
    !isServerlessRuntime || process.env.ATLAS_SYNC_ON_VERCEL === "true";

  if (shouldSyncAtlasIp && hasAtlasCredentials()) {
    try {
      const syncResult = await syncCurrentIpToAtlasAccessList();
      if (syncResult?.updated) {
        console.log(
          `[Atlas API] Added temporary IP access entry (${syncResult.ipAddress}) until ${syncResult.deleteAfterDate}`
        );
      }
    } catch (err) {
      console.warn(
        `[Atlas API] Access list sync skipped/failed [${err?.code || "ERR"} | status ${
          err?.statusCode || "N/A"
        }]: ${err?.message}`
      );
    }
  }

  return connectDB();
}

// Initiate MongoDB connection on startup in persistent Node servers
if (!isServerlessRuntime) {
  ensureAtlasAccessAndConnect();
}

// Ensure MongoDB is connected before executing API routes (awaits in-flight or reconnects on demand)
app.use("/api", async (req, res, next) => {
  if (isDBConnected()) {
    return next();
  }

  const connected = await ensureAtlasAccessAndConnect();
  if (connected && isDBConnected()) {
    return next();
  }

  return res.status(503).json({
    message:
      "Database is temporarily unavailable and reconnecting. Please try again in a moment.",
    dbState: getDBStatus(),
    details: getLastError() || undefined,
  });
});

// API Routes
app.use("/api/auth/oauth", oauthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/interviews", interviewRoutes);
app.use("/api/resume", resumeRoutes);
app.use("/api/coding", codingRoutes);
app.use("/api/assessment", assessmentRoutes);
app.use("/api/practice", practiceRoutes);
app.use("/api/leaderboard", leaderboardRoutes);
app.use("/api/roadmap", roadmapRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/feedback", feedbackRoutes);

// Health Check & Readiness APIs
app.get("/", (req, res) => {
  res.json({
    message: "InterviewAI Backend is Running Successfully!",
    dbConnected: isDBConnected(),
    dbState: getDBStatus(),
  });
});

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    dbConnected: isDBConnected(),
    dbState: getDBStatus(),
  });
});

app.get("/ready", (req, res) => {
  const connected = isDBConnected();
  res.status(connected ? 200 : 503).json({
    ready: connected,
    dbConnected: connected,
    dbState: getDBStatus(),
    error: connected ? undefined : getLastError() || undefined,
  });
});

// Unknown route handler
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
});

// Global error handler
app.use((err, req, res, next) => {
  void next;
  const status = err.statusCode || 500;
  res.status(status).json({
    message: err.message || "Internal server error",
  });
});

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || "0.0.0.0";

if (!isServerlessRuntime) {
  const server = app.listen(PORT, HOST, () => {
    console.log(`InterviewAI Server running on http://${HOST}:${PORT}`);
  });

  async function shutdown(signal) {
    console.log(`${signal} received. Closing HTTP server and MongoDB connection...`);
    server.close(async () => {
      try {
        await closeDB();
      } finally {
        process.exit(0);
      }
    });
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

module.exports = app;
