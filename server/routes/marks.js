
const express = require("express");
const mongoose = require("mongoose");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Marks Schema
const markSchema = new mongoose.Schema(
    {
        subject: {
            type: String,
            required: true
        },
        assessment: {
            type: String,
            required: true
        },
        score: {
            type: Number,
            required: true,
            min: 0
        },
        totalMarks: {
            type: Number,
            required: true,
            min: 1
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    { timestamps: true }
);

const Mark =
    mongoose.models.Mark || mongoose.model("Mark", markSchema);

// Protect all marks routes
router.use(authMiddleware);

// 1. GET - View all marks
router.get("/", async (req, res) => {
    try {
        const marks = await Mark.find({ user: req.user.id });
        res.status(200).json(marks);
    } catch (error) {
        res.status(500).json({
            message: "Error fetching marks",
            error: error.message
        });
    }
});

// 2. POST - Add new marks
router.post("/", async (req, res) => {
    try {
        const { subject, assessment, score, totalMarks } = req.body;

        if (!subject || !assessment || score === undefined ||
            totalMarks === undefined) {
            return res.status(400).json({
                message: "Please provide all marks details"
            });
        }

        const newMark = await Mark.create({
            subject,
            assessment,
            score,
            totalMarks,
            user: req.user.id
        });

        res.status(201).json({
            message: "Marks added successfully",
            mark: newMark
        });
    } catch (error) {
        res.status(400).json({
            message: "Error adding marks",
            error: error.message
        });
    }
});

// 3. PUT - Edit existing marks
router.put("/:id", async (req, res) => {
    try {
        const { subject, assessment, score, totalMarks } = req.body;

        const updatedMark = await Mark.findOneAndUpdate(
            {
                _id: req.params.id,
                user: req.user.id
            },
            {
                subject,
                assessment,
                score,
                totalMarks
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!updatedMark) {
            return res.status(404).json({
                message: "Marks not found"
            });
        }

        res.status(200).json({
            message: "Marks updated successfully",
            mark: updatedMark
        });
    } catch (error) {
        res.status(400).json({
            message: "Error updating marks",
            error: error.message
        });
    }
});

// 4. DELETE - Delete existing marks
router.delete("/:id", async (req, res) => {
    try {
        const deletedMark = await Mark.findOneAndDelete({
            _id: req.params.id,
            user: req.user.id
        });

        if (!deletedMark) {
            return res.status(404).json({
                message: "Marks not found"
            });
        }

        res.status(200).json({
            message: "Marks deleted successfully"
        });
    } catch (error) {
        res.status(400).json({
            message: "Error deleting marks",
            error: error.message
        });
    }
});

module.exports = router;
