const path = require("path");
const express = require("express");
const cors = require("cors");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const {
  connectDB,
  isDBConnected,
  getDBStatus,
  getLastError,
  closeDB,
} = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const interviewRoutes = require("./routes/interviewRoutes");
const resumeRoutes = require("./routes/resumeRoutes");

const app = express();

const allowedOrigins = (
  process.env.CLIENT_URL ||
  "http://localhost:5173,http://localhost:5174,http://localhost:5175"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("CORS: Origin not allowed"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "2mb" }));

// Initiate MongoDB connection on startup
connectDB();

// Ensure MongoDB is connected before executing API routes (awaits in-flight or reconnects on demand)
app.use("/api", async (req, res, next) => {
  if (isDBConnected()) {
    return next();
  }

  const connected = await connectDB();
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
app.use("/api/auth", authRoutes);
app.use("/api/interviews", interviewRoutes);
app.use("/api/resume", resumeRoutes);

// Health Check API
app.get("/", (req, res) => {
  res.json({
    message: "InterviewAI Backend is Running Successfully!",
    dbConnected: isDBConnected(),
    dbState: getDBStatus(),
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

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`InterviewAI Server running on port ${PORT}`);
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
