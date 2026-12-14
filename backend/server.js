
import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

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

// Resolve project directories
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const frontendDistPath = path.resolve(
  __dirname,
  "../frontend/dist"
);

// Serve uploaded files
app.use("/uploads", express.static("uploads"));

// CORS Configuration
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  })
);

// Middleware
app.use(express.json({ limit: "20kb" }));

// Serve React Frontend static files
app.use(express.static(frontendDistPath));

// Backend Health Check / Frontend Home
app.get("/", (req, res) => {
  const indexPath = path.join(frontendDistPath, "index.html");

  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }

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

// React Router SPA Fallback
app.get("/{*splat}", (req, res, next) => {
  // Do not return React HTML for unknown API endpoints
  if (req.path.startsWith("/api/")) {
    return next();
  }

  const indexPath = path.join(frontendDistPath, "index.html");

  if (fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }

  res.status(404).send("Frontend build not found");
});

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
        "MONGO_URI, JWT_SECRET, OTP_SECRET and FRONTEND_URL must be configured"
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

    // Start Server
    app.listen(PORT, () => {
      console.log(`Backend running on port ${PORT}`);
      console.log("React Frontend directory:", frontendDistPath);
    });

  } catch (error) {
    console.error("Startup error:", error.message);
    process.exit(1);
  }
}

startServer();
