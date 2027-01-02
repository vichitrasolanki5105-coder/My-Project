const mongoose = require("mongoose");

const oauthStateSchema = new mongoose.Schema(
  {
    state: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ["google", "github", "linkedin"],
      required: true,
    },
    redirectOrigin: {
      type: String,
      required: true,
      trim: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 },
    },
  },
  { timestamps: true }
);

module.exports =
  mongoose.models.OAuthState || mongoose.model("OAuthState", oauthStateSchema);
