/**
 * Secure one-time CLI script to grant the Admin role ONLY to the email
 * configured in backend/.env -> ADMIN_EMAIL.
 *
 * Usage:
 *   1. Set ADMIN_EMAIL=your-registered-email@example.com in backend/.env
 *   2. Run: node ai-interviewer/backend/scripts/create-admin.js
 *
 * To create a brand-new account instead of promoting an existing one, also pass
 * ADMIN_PASSWORD (and optional ADMIN_NAME) via environment variables.
 */
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env"), quiet: true });

const { connectDB, closeDB } = require("../config/db");
const User = require("../models/user");

async function main() {
  const configuredEmail = String(process.env.ADMIN_EMAIL || "")
    .trim()
    .toLowerCase();

  if (!configuredEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredEmail)) {
    console.error(
      "ERROR: Set a valid ADMIN_EMAIL in ai-interviewer/backend/.env before running this script."
    );
    process.exit(1);
  }

  const argEmail = process.argv[2] ? String(process.argv[2]).trim().toLowerCase() : "";
  if (argEmail && argEmail !== configuredEmail) {
    console.error(
      "ERROR: Refused. Only the email configured in ADMIN_EMAIL may receive admin privileges."
    );
    process.exit(1);
  }

  const password = String(process.env.ADMIN_PASSWORD || "");
  const name = String(process.env.ADMIN_NAME || "Admin").trim();

  await connectDB();

  try {
    // Ensure only the configured ADMIN_EMAIL holds the admin role
    const demoted = await User.updateMany(
      { role: "admin", email: { $ne: configuredEmail } },
      { $set: { role: "user" } }
    );
    if (demoted.modifiedCount > 0) {
      console.log(
        `Revoked admin role from ${demoted.modifiedCount} non-owner account(s).`
      );
    }

    const existing = await User.findOne({ email: configuredEmail });
    if (existing) {
      existing.role = "admin";
      existing.isActive = true;
      if (password && password.length >= 6) {
        existing.password = password;
      }
      await existing.save();
      console.log(`Authorized owner account (${configuredEmail}) as role: admin.`);
    } else {
      if (!password || password.length < 6) {
        console.error(
          `ERROR: Account (${configuredEmail}) is not registered yet. Register it first or pass ADMIN_PASSWORD (min 6 chars) to create it.`
        );
        process.exitCode = 1;
        return;
      }
      await User.create({
        name,
        email: configuredEmail,
        password,
        role: "admin",
        isActive: true,
      });
      console.log(`Created authorized admin account (${configuredEmail}) successfully.`);
    }
  } finally {
    await closeDB();
  }
}

main().catch((err) => {
  console.error("Failed to configure admin account:", err.message);
  process.exit(1);
});
