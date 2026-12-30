const express = require("express");
const router = express.Router();
const Feedback = require("../models/Feedback");
const { protect } = require("../middleware/authMiddleware");

// POST /api/feedback - Authenticated user submits platform feedback
router.post("/", protect, async (req, res) => {
  try {
    const rating = Number(req.body?.rating);
    const category = String(req.body?.category || "General").trim();
    const comment = String(req.body?.comment || "").trim();

    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: "Rating must be between 1 and 5." });
    }
    if (!comment) {
      return res.status(400).json({ message: "Please include a comment." });
    }

    const entry = await Feedback.create({
      user: req.user._id,
      userName: req.user.name || "Candidate",
      rating: Math.round(rating),
      category,
      comment,
      status: "pending",
    });

    return res.status(201).json({
      message: "Thank you! Your feedback has been submitted.",
      feedback: { id: entry._id, rating: entry.rating, category: entry.category },
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to submit feedback.",
    });
  }
});

module.exports = router;
