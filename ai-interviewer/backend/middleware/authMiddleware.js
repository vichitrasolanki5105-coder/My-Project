const jwt = require("jsonwebtoken");
const User = require("../models/user");

/**
 * Verifies the Bearer JWT token and attaches the authenticated user
 * (without password) to req.user.
 */
async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Not authorized. Missing authentication token.",
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        message: "Not authorized. Empty authentication token.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(401).json({
        message: "User account no longer exists.",
      });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({
      message: "Session expired or invalid token. Please sign in again.",
    });
  }
}

module.exports = { protect };
