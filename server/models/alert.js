
const mongoose = require("mongoose");

const alertSchema = new mongoose.Schema({
    message: {
        type: String,
        required: true
    },

    type: {
        type: String,
        default: "Reminder"
    },

    isRead: {
        type: Boolean,
        default: false
    },

    date: {
        type: Date,
        default: Date.now
    },

    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model("Alert", alertSchema);
