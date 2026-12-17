const express = require("express");
const mongoose = require("mongoose");
const Alert = require("../models/alert");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authMiddleware);

// Get all alerts for the logged-in user
router.get("/", async (req, res) => {
    try {
        const alerts = await Alert.find({
            user: req.user.id
        }).sort({ date: -1 });

        res.status(200).json(alerts);
    } catch (error) {
        res.status(500).json({ message: "Unable to retrieve alerts" });
    }
});

// Create an alert
router.post("/", async (req, res) => {
    try {
        const { message, type } = req.body;

        if (!message || typeof message !== "string" || !message.trim()) {
            return res.status(400).json({
                message: "Alert message is required"
            });
        }

        const alert = await Alert.create({
            message: message.trim(),
            type,
            user: req.user.id
        });

        res.status(201).json(alert);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Mark an alert as read
router.patch("/:id/read", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid alert ID" });
        }

        const alert = await Alert.findOneAndUpdate(
            { _id: req.params.id, user: req.user.id },
            { isRead: true },
            { new: true, runValidators: true }
        );

        if (!alert) {
            return res.status(404).json({ message: "Alert not found" });
        }

        res.status(200).json({
            message: "Alert marked as read",
            alert
        });
    } catch (error) {
        res.status(500).json({ message: "Unable to update alert" });
    }
});

// Delete an alert
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid alert ID" });
        }

        const alert = await Alert.findOneAndDelete({
            _id: req.params.id,
            user: req.user.id
        });

        if (!alert) {
            return res.status(404).json({ message: "Alert not found" });
        }

        res.status(200).json({
            message: "Alert deleted successfully"
        });
    } catch (error) {
        res.status(500).json({ message: "Unable to delete alert" });
    }
});

module.exports = router;
