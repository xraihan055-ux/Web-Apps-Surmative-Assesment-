const express = require("express");
const mongoose = require("mongoose");
const Task = require("../models/task");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authMiddleware);

const validPriorities = ["Low", "Medium", "High"];
const validStatuses = ["Pending", "Completed"];

// Get all tasks for the logged-in user
router.get("/", async (req, res) => {
    try {
        const tasks = await Task.find({ user: req.user.id });
        res.status(200).json(tasks);
    } catch (error) {
        res.status(500).json({ message: "Unable to retrieve tasks" });
    }
});

// Create a task
router.post("/", async (req, res) => {
    try {
        const { title, description, subject, dueDate, priority, status } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({ message: "Task title is required" });
        }

        if (priority && !validPriorities.includes(priority)) {
            return res.status(400).json({
                message: "Priority must be Low, Medium, or High"
            });
        }

        if (status && !validStatuses.includes(status)) {
            return res.status(400).json({
                message: "Status must be Pending or Completed"
            });
        }

        if (dueDate && isNaN(Date.parse(dueDate))) {
            return res.status(400).json({ message: "Please enter a valid due date" });
        }

        const task = await Task.create({
            title: title.trim(),
            description,
            subject,
            dueDate,
            priority,
            status,
            user: req.user.id
        });

        res.status(201).json(task);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Update a task
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid task ID" });
        }

        const allowedFields = [
            "title", "description", "subject",
            "dueDate", "priority", "status"
        ];

        const updates = {};

        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        });

        if (updates.title !== undefined) {
            if (typeof updates.title !== "string" || !updates.title.trim()) {
                return res.status(400).json({ message: "Task title cannot be empty" });
            }
            updates.title = updates.title.trim();
        }

        if (updates.priority !== undefined &&
            !validPriorities.includes(updates.priority)) {
            return res.status(400).json({
                message: "Priority must be Low, Medium, or High"
            });
        }

        if (updates.status !== undefined &&
            !validStatuses.includes(updates.status)) {
            return res.status(400).json({
                message: "Status must be Pending or Completed"
            });
        }

        if (updates.dueDate && isNaN(Date.parse(updates.dueDate))) {
            return res.status(400).json({ message: "Please enter a valid due date" });
        }

        const task = await Task.findOneAndUpdate(
            { _id: req.params.id, user: req.user.id },
            updates,
            { new: true, runValidators: true }
        );

        if (!task) {
            return res.status(404).json({ message: "Task not found" });
        }

        res.status(200).json(task);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
});

// Delete a task
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ message: "Invalid task ID" });
        }

        const task = await Task.findOneAndDelete({
            _id: req.params.id,
            user: req.user.id
        });

        if (!task) {
            return res.status(404).json({ message: "Task not found" });
        }

        res.status(200).json({ message: "Task deleted successfully" });
    } catch (error) {
        res.status(500).json({ message: "Unable to delete task" });
    }
});

module.exports = router;
