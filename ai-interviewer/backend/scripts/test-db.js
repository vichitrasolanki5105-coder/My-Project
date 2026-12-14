const path = require("path");
const mongoose = require("mongoose");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const { connectDB, isDBConnected, closeDB } = require("../config/db");
const User = require("../models/user");
const Interview = require("../models/Interview");

async function verifyConnection() {
  console.log("Testing MongoDB Atlas connection...");
  const ok = await connectDB();

  if (!ok || !isDBConnected()) {
    console.error("MongoDB connection test FAILED.");
    await closeDB();
    process.exit(1);
  }

  const db = mongoose.connection.db;
  const ping = await db.admin().ping();
  const userCount = await User.countDocuments();
  const interviewCount = await Interview.countDocuments();

  console.log("Database:", db.databaseName);
  console.log("Ping:", ping);
  console.log("Users collection count:", userCount);
  console.log("Interviews collection count:", interviewCount);
  console.log("MongoDB connection test PASSED!");

  await closeDB();
  process.exit(0);
}

verifyConnection().catch(async (err) => {
  console.error("Unexpected test error:", err);
  await closeDB();
  process.exit(1);
});
