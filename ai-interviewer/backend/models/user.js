const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        password: {
            type: String,
            required: function () {
                return !this.authProvider || this.authProvider === "local";
            },
            minlength: 6,
            default: undefined
        },

        authProvider: {
            type: String,
            enum: ["local", "google", "github", "linkedin"],
            default: "local"
        },

        isEmailVerified: {
            type: Boolean,
            default: false
        },

        oauthProviders: {
            googleId: { type: String, default: null },
            githubId: { type: String, default: null },
            linkedinId: { type: String, default: null }
        },

        role: {
            type: String,
            enum: ["user", "admin"],
            default: "user",
            index: true
        },

        isActive: {
            type: Boolean,
            default: true
        },

        notificationPreferences: {
            emailNotifications: {
                type: Boolean,
                default: true
            },
            interviewResultEmails: {
                type: Boolean,
                default: true
            },
            learningRoadmapEmails: {
                type: Boolean,
                default: true
            },
            performanceReportEmails: {
                type: Boolean,
                default: true
            }
        },

        passwordResetTokenHash: {
            type: String,
            default: null
        },

        passwordResetExpiresAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

// Password hashing
userSchema.pre("save", async function () {
    if (!this.isModified("password") || !this.password) return;
    // Allow pre-hashed bcrypt passwords when creating user from verified OTP
    if (/^\$2[aby]\$\d{2}\$.{53}$/.test(this.password)) return;

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

// Password checking
userSchema.methods.comparePassword = async function (enteredPassword) {
    if (!this.password) return false;
    return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);

module.exports = User;