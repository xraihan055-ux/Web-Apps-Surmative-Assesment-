const express = require("express");
const mongoose = require("mongoose");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authMiddleware);

const markSchema = new mongoose.Schema({
    subject: { type: String, required: true },
    assessment: {
        type: String,
        required: true
    },
    score: { type: Number, required: true, min: 0 },
    totalMarks: { type: Number, required: true, min: 1 },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }
}, { timestamps: true });

const Mark = mongoose.models.Mark || mongoose.model("Mark", markSchema);

// Get marks belonging to the logged-in user
router.get("/", async (req, res) => {
    try {
        const marks = await Mark.find({ user: req.user.id });
        res.status(200).json(marks);
    } catch (error) {
        res.status(500).json({ message: "Unable to retrieve marks" });
    }
});

// Add a mark
router.post("/", async (req, res) => {
    try {
        const { subject, assessment, score, totalMarks } = req.body;

        if (!subject || typeof subject !== "string" || !subject.trim()) {
            return res.status(400).json({ message: "Subject is required" });
        }

        if (score === undefined || totalMarks === undefined) {
            return res.status(400).json({
                message: "Score and total marks are required"
            });
        }

        if (!Number.isFinite(score) || !Number.isFinite(totalMarks)) {
            return res.status(400).json({
                message: "Score and total marks must be numbers"
            });
        }

        if (totalMarks <= 0 || score < 0 || score > totalMarks) {
            return res.status(400).json({
                message: "Enter a valid score between 0 and total marks"
            });
        }

        const mark = await Mark.create({
            subject: subject.trim(),
            assessment,
            score,
            totalMarks,
            user: req.user.id
        });

        res.status(201).json(mark);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

module.exports = router;