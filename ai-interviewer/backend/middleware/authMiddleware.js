const jwt = require("jsonwebtoken");
const User = require("../models/user");

function getConfiguredAdminEmail() {
  return String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
}

/**
 * Verifies that the user BOTH has role === "admin" in MongoDB
 * AND matches the backend ADMIN_EMAIL environment variable.
 * Fails closed (returns false) if ADMIN_EMAIL is not configured.
 */
function isAuthorizedAdmin(user) {
  const configuredEmail = getConfiguredAdminEmail();
  if (!configuredEmail || !user) return false;
  const userEmail = String(user.email || "").trim().toLowerCase();
  return user.role === "admin" && userEmail === configuredEmail;
}

/**
 * Verifies the Bearer JWT token and attaches the authenticated user
 * (without password or reset tokens) to req.user.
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
    const user = await User.findById(decoded.id).select(
      "-password -passwordResetTokenHash -passwordResetExpiresAt"
    );

    if (!user) {
      return res.status(401).json({
        message: "User account no longer exists.",
      });
    }

    if (user.isActive === false) {
      return res.status(403).json({
        message: "Your account has been deactivated. Please contact an administrator.",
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

/**
 * Strict server-side Admin role + ADMIN_EMAIL guard. Must always run after protect().
 */
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      message: "Authentication required.",
    });
  }

  if (!getConfiguredAdminEmail()) {
    return res.status(403).json({
      message: "Admin access is disabled because ADMIN_EMAIL is not configured on the server.",
    });
  }

  if (!isAuthorizedAdmin(req.user)) {
    return res.status(403).json({
      message: "Forbidden. Only the authorized admin account can access this resource.",
    });
  }

  return next();
}

module.exports = {
  protect,
  requireAdmin,
  isAuthorizedAdmin,
  getConfiguredAdminEmail,
};
