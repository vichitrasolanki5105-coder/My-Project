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
            required: true,
            minlength: 6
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
    if (!this.isModified("password")) return;

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
});

// Password checking
userSchema.methods.comparePassword = async function (enteredPassword) {
    return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);

module.exports = User;