const dns = require('node:dns');

dns.setServers(['8.8.8.8', '8.8.4.4']);

const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");

const connectDB = require("./config/db");

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// API routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/tasks", require("./routes/tasks"));
app.use("/api/marks", require("./routes/marks"));
app.use("/api/alerts", require("./routes/alerts"));

// Test route
app.get("/", (req, res) => {
    res.send("Study Task Flow Backend is Running!");
});


// Handle routes that do not exist
app.use((req, res) => {
    res.status(404).json({
        message: "API route not found"
    });
});

// General error handler
app.use((error, req, res, next) => {
    console.error("Server Error:", error.message);

    if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
        return res.status(400).json({
            message: "Invalid JSON format"
        });
    }

    res.status(error.status || 500).json({
        message: error.status ? error.message : "Internal server error"
    });
});

// Start server after database connection
const startServer = async () => {
    await connectDB();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
};

startServer();
