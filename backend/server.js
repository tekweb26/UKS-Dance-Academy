
import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";

import authRoutes from "./routes/authRoutes.js";
import signupRoutes from "./routes/signupRoutes.js";
import User from "./models/User.js";
import applicationRoutes from "./routes/applicationRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import batchRoutes from "./routes/batchRoutes.js";
import branchRoutes from "./routes/branchRoutes.js";
import syllabusRoutes from "./routes/syllabusRoutes.js";
import resourcesRoutes from "./routes/resourcesRoutes.js";
import questionPaperRoutes from "./routes/questionPaperRoutes.js";
import feeRoutes from "./routes/feeRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";

const app = express();
const PORT = process.env.PORT || 5000;

// Serve uploaded files
app.use("/uploads", express.static("uploads"));

// CORS Configuration for React Frontend
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  })
);

// Middleware
app.use(express.json({ limit: "20kb" }));

// Backend Health Check
app.get("/", (req, res) => {
  res.send("Backend server is running!");
});

// All Existing API Routes (Unchanged)
app.use("/api/auth", authRoutes);
app.use("/api/signup", signupRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/batches", batchRoutes);
app.use("/api/branches", branchRoutes);
app.use("/api/syllabus", syllabusRoutes);
app.use("/api/resources", resourcesRoutes);
app.use("/api/question-papers", questionPaperRoutes);
app.use("/api/fees", feeRoutes);
app.use("/api/notifications", notificationRoutes);

// Development-only diagnostic endpoint
if (process.env.NODE_ENV !== "production") {
  app.get("/api/check-users", async (req, res) => {
    try {
      const users = await User.find()
        .select("-password -remember_token")
        .lean();

      res.json({
        database: mongoose.connection.name,
        count: users.length,
        users,
      });
    } catch (error) {
      console.error("Users fetch failed:", error.message);
      res.status(500).json({
        message: "Users fetch failed",
      });
    }
  });
}

// Start Backend Server
async function startServer() {
  try {
    // Check Environment Variables
    if (
      !process.env.MONGO_URI ||
      !process.env.JWT_SECRET ||
      !process.env.OTP_SECRET ||
      !process.env.FRONTEND_URL
    ) {
      throw new Error(
        "MONGO_URI, JWT_SECRET, OTP_SECRET and FRONTEND_URL must be configured in .env"
      );
    }

    // Connect MongoDB
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected successfully!");
    console.log("Connected database:", mongoose.connection.name);

    // Verify Gmail SMTP
    const transporter = (
      await import("./utils/mailer.js")
    ).default;

    try {
      await transporter.verify();
      console.log("Gmail SMTP connected successfully!");
    } catch (error) {
      console.error(
        "Gmail SMTP connection failed:",
        error.message
      );
    }

    // Start Express Server
    app.listen(PORT, () => {
      console.log(`Backend running on port ${PORT}`);
    });

  } catch (error) {
    console.error("Startup error:", error.message);
    process.exit(1);
  }
}

startServer();
