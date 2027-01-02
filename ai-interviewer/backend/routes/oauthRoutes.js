const crypto = require("crypto");
const express = require("express");
const jwt = require("jsonwebtoken");
const router = express.Router();

const User = require("../models/user");
const OAuthState = require("../models/OAuthState");
const { getAppBaseUrl, dispatchEmailInBackground } = require("../services/emailService");
const { buildWelcomeEmail } = require("../services/emailTemplates");

const SUPPORTED_PROVIDERS = ["google", "github", "linkedin"];

function getProviderConfig(provider) {
  if (provider === "google") {
    return {
      clientId: String(process.env.GOOGLE_CLIENT_ID || "").trim(),
      clientSecret: String(process.env.GOOGLE_CLIENT_SECRET || "").trim(),
      authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenUrl: "https://oauth2.googleapis.com/token",
      scope: "openid email profile",
    };
  }
  if (provider === "github") {
    return {
      clientId: String(process.env.GITHUB_CLIENT_ID || "").trim(),
      clientSecret: String(process.env.GITHUB_CLIENT_SECRET || "").trim(),
      authUrl: "https://github.com/login/oauth/authorize",
      tokenUrl: "https://github.com/login/oauth/access_token",
      scope: "read:user user:email",
    };
  }
  if (provider === "linkedin") {
    return {
      clientId: String(process.env.LINKEDIN_CLIENT_ID || "").trim(),
      clientSecret: String(process.env.LINKEDIN_CLIENT_SECRET || "").trim(),
      authUrl: "https://www.linkedin.com/oauth/v2/authorization",
      tokenUrl: "https://www.linkedin.com/oauth/v2/accessToken",
      scope: "openid profile email",
    };
  }
  return null;
}

function getBackendBaseUrl(req) {
  const configured = String(process.env.BACKEND_URL || "").trim().replace(/\/$/, "");
  if (configured) return configured;

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${String(process.env.VERCEL_PROJECT_PRODUCTION_URL).replace(/^https?:\/\//i, "").replace(/\/$/, "")}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${String(process.env.VERCEL_URL).replace(/^https?:\/\//i, "").replace(/\/$/, "")}`;
  }

  const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "http").split(",")[0].trim();
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "localhost:5000").split(",")[0].trim();
  return `${proto}://${host}`;
}

function redirectWithError(res, origin, message) {
  const safeOrigin = String(origin || "http://localhost:5173").replace(/\/$/, "");
  return res.redirect(`${safeOrigin}/?oauthError=${encodeURIComponent(message)}`);
}

// GET /api/auth/oauth/providers - Reports which OAuth providers have real server credentials configured
router.get("/providers", (req, res) => {
  const backendBase = getBackendBaseUrl(req);
  const providers = {};
  for (const p of SUPPORTED_PROVIDERS) {
    const cfg = getProviderConfig(p);
    providers[p] = {
      configured: Boolean(cfg?.clientId && cfg?.clientSecret),
      callbackUrl: `${backendBase}/api/auth/oauth/${p}/callback`,
    };
  }
  return res.json({ providers });
});

// GET /api/auth/oauth/:provider - Start real OAuth 2.0 flow with CSRF state token
router.get("/:provider", async (req, res) => {
  try {
    const provider = String(req.params.provider || "").toLowerCase();
    if (!SUPPORTED_PROVIDERS.includes(provider)) {
      return res.status(404).json({ message: "Unsupported OAuth provider." });
    }

    const appOrigin = getAppBaseUrl(req);
    const cfg = getProviderConfig(provider);
    if (!cfg || !cfg.clientId || !cfg.clientSecret) {
      return redirectWithError(
        res,
        appOrigin,
        `${provider.charAt(0).toUpperCase() + provider.slice(1)} OAuth is not configured on the server yet.`
      );
    }

    const state = crypto.randomBytes(24).toString("hex");
    await OAuthState.create({
      state,
      provider,
      redirectOrigin: appOrigin,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    const redirectUri = `${getBackendBaseUrl(req)}/api/auth/oauth/${provider}/callback`;
    const params = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: cfg.scope,
      state,
    });

    if (provider === "google") {
      params.set("access_type", "online");
      params.set("prompt", "select_account");
    }

    return res.redirect(`${cfg.authUrl}?${params.toString()}`);
  } catch (error) {
    return redirectWithError(
      res,
      getAppBaseUrl(req),
      error.message || "Unable to start social login."
    );
  }
});

async function exchangeOAuthProfile(provider, code, redirectUri, cfg) {
  const tokenParams = new URLSearchParams({
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
    code,
    redirect_uri: redirectUri,
  });
  if (provider === "google" || provider === "linkedin") {
    tokenParams.set("grant_type", "authorization_code");
  }

  const tokenRes = await fetch(cfg.tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: tokenParams.toString(),
  });
  const tokenData = await tokenRes.json().catch(() => ({}));
  const accessToken = tokenData.access_token;
  if (!tokenRes.ok || !accessToken) {
    throw new Error(`Failed to exchange ${provider} authorization code.`);
  }

  if (provider === "google") {
    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const profile = await profileRes.json().catch(() => ({}));
    if (!profileRes.ok || !profile.email) {
      throw new Error("Could not retrieve verified email from Google.");
    }
    return {
      providerId: String(profile.sub || ""),
      email: String(profile.email).trim().toLowerCase(),
      name: String(profile.name || profile.given_name || "Google User").trim(),
      emailVerified: Boolean(profile.email_verified),
    };
  }

  if (provider === "github") {
    const [userRes, emailsRes] = await Promise.all([
      fetch("https://api.github.com/user", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "InterviewAI",
        },
      }),
      fetch("https://api.github.com/user/emails", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "InterviewAI",
        },
      }),
    ]);
    const ghUser = await userRes.json().catch(() => ({}));
    const ghEmails = await emailsRes.json().catch(() => []);
    let email = ghUser.email ? String(ghUser.email).trim().toLowerCase() : "";
    let emailVerified = false;
    if (Array.isArray(ghEmails)) {
      const primary =
        ghEmails.find((e) => e.primary && e.verified) ||
        ghEmails.find((e) => e.verified) ||
        ghEmails[0];
      if (primary?.email) {
        email = String(primary.email).trim().toLowerCase();
        emailVerified = Boolean(primary.verified);
      }
    }
    if (!email) {
      throw new Error("GitHub did not provide a verified email address.");
    }
    return {
      providerId: String(ghUser.id || ""),
      email,
      name: String(ghUser.name || ghUser.login || "GitHub User").trim(),
      emailVerified,
    };
  }

  // LinkedIn OpenID Connect userinfo
  const liRes = await fetch("https://api.linkedin.com/v2/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const liProfile = await liRes.json().catch(() => ({}));
  if (!liRes.ok || !liProfile.email) {
    throw new Error("Could not retrieve verified email from LinkedIn.");
  }
  return {
    providerId: String(liProfile.sub || ""),
    email: String(liProfile.email).trim().toLowerCase(),
    name: String(liProfile.name || liProfile.given_name || "LinkedIn User").trim(),
    emailVerified: Boolean(liProfile.email_verified),
  };
}

// GET /api/auth/oauth/:provider/callback - Validate state, fetch profile, sign in / create user
router.get("/:provider/callback", async (req, res) => {
  const provider = String(req.params.provider || "").toLowerCase();
  const fallbackOrigin = getAppBaseUrl(req);

  try {
    if (!SUPPORTED_PROVIDERS.includes(provider)) {
      return redirectWithError(res, fallbackOrigin, "Unsupported OAuth provider.");
    }

    const code = String(req.query?.code || "").trim();
    const state = String(req.query?.state || "").trim();
    const oauthErr = String(req.query?.error || "").trim();

    if (oauthErr) {
      return redirectWithError(res, fallbackOrigin, `Authentication cancelled (${oauthErr}).`);
    }
    if (!code || !state) {
      return redirectWithError(res, fallbackOrigin, "Missing OAuth authorization code or state.");
    }

    const stateDoc = await OAuthState.findOneAndDelete({
      state,
      provider,
      expiresAt: { $gt: new Date() },
    });
    if (!stateDoc) {
      return redirectWithError(
        res,
        fallbackOrigin,
        "Invalid or expired OAuth session. Please try signing in again."
      );
    }

    const appOrigin = stateDoc.redirectOrigin || fallbackOrigin;
    const cfg = getProviderConfig(provider);
    if (!cfg || !cfg.clientId || !cfg.clientSecret) {
      return redirectWithError(res, appOrigin, `${provider} OAuth credentials are missing.`);
    }

    const redirectUri = `${getBackendBaseUrl(req)}/api/auth/oauth/${provider}/callback`;
    const profile = await exchangeOAuthProfile(provider, code, redirectUri, cfg);

    let user = await User.findOne({ email: profile.email });
    let isNew = false;

    if (!user) {
      isNew = true;
      user = await User.create({
        name: profile.name,
        email: profile.email,
        authProvider: provider,
        isEmailVerified: true,
        oauthProviders: {
          googleId: provider === "google" ? profile.providerId : null,
          githubId: provider === "github" ? profile.providerId : null,
          linkedinId: provider === "linkedin" ? profile.providerId : null,
        },
        role: "user", // Strictly never grant admin privileges via social signup
        isActive: true,
      });
    } else {
      if (user.isActive === false) {
        return redirectWithError(
          res,
          appOrigin,
          "Your account has been deactivated. Please contact an administrator."
        );
      }
      // Link provider ID without overwriting role or existing account data
      const fieldKey = `${provider}Id`;
      if (!user.oauthProviders) user.oauthProviders = {};
      if (profile.providerId && user.oauthProviders[fieldKey] !== profile.providerId) {
        user.oauthProviders[fieldKey] = profile.providerId;
      }
      if (!user.isEmailVerified && profile.emailVerified) {
        user.isEmailVerified = true;
      }
      await user.save();
    }

    if (isNew) {
      dispatchEmailInBackground({
        user,
        emailType: "welcome",
        eventKey: `welcome:${user._id}`,
        preferenceKey: "emailNotifications",
        to: user.email,
        template: buildWelcomeEmail({ name: user.name, appUrl: appOrigin }),
      });
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
    return res.redirect(`${appOrigin}/?oauthToken=${encodeURIComponent(token)}`);
  } catch (error) {
    return redirectWithError(
      res,
      fallbackOrigin,
      error.message || "Social authentication failed. Please try again."
    );
  }
});

module.exports = router;
