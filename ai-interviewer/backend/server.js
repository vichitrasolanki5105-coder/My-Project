const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");

const app = express();

app.use(cors());
app.use(express.json());

// MongoDB Connection
async function connectDB() {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 10000
        });

        console.log("MongoDB Connected Successfully!");
    } catch (error) {
        console.log("MongoDB Connection Error:", error.message);
    }
}

connectDB();

// Authentication Routes
app.use("/api/auth", authRoutes);

// Test API
app.get("/", (req, res) => {
    res.json({
        message: "InterviewAI Backend is Running Successfully!"
    });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`InterviewAI Server running on port ${PORT}`);
});