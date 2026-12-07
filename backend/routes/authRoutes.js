
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import validator from "validator";

import User from "../models/User.js";
import Admin from "../models/Admin.js";
import auth from "../middleware/auth.js";

import crypto from "crypto";
import rateLimit from "express-rate-limit";
import PasswordReset from "../models/PasswordReset.js";
import transporter from "../utils/mailer.js";

const router = express.Router();

// ==================== REGISTER STUDENT ====================
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        message: "Name, email and password are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!validator.isEmail(normalizedEmail)) {
      return res.status(400).json({
        message: "Please enter a valid email address",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters",
      });
    }

    // Check both collections
    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    const existingAdmin = await Admin.findOne({
      email: normalizedEmail,
    });

    if (existingUser || existingAdmin) {
      return res.status(409).json({
        message: "Email already registered",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      is_admin: 0,
      email_verified_at: null,
      remember_token: null,
      status: "Pending",
    });

    return res.status(201).json({
      message: "Registration successful",
      user: {
        _id: user._id,
        id: user.id,
        name: user.name,
        email: user.email,
        email_verified_at: user.email_verified_at,
        is_admin: 0,
        status: user.status,
      },
    });
  } catch (error) {
    console.error("Register error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Email or ID already exists",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: error.message,
      });
    }

    return res.status(500).json({
      message: "Server error during registration",
    });
  }
});

router.get("/me", auth, (req, res) => {
  const account = req.user;

  return res.status(200).json({
    success: true,
    user: {
      _id: account._id,
      ...(req.role === "student" ? { id: account.id } : {}),
      name: account.name,
      email: account.email,
      role: req.role,
      is_admin: req.role === "admin" ? 1 : 0,
      status: account.status,
      ...(req.role === "student"
        ? { application_status: account.application_status }
        : {}),
    },
  });
});

// ==================== PASSWORD RESET RATE LIMITERS ====================

const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});


// ==================== FORGOT PASSWORD ====================

router.post(
  "/forgot-password",
  forgotPasswordLimiter,
  async (req, res) => {
    try {
      const email = String(req.body.email || "")
        .trim()
        .toLowerCase();

      if (!validator.isEmail(email)) {
        return res.status(400).json({
          message: "Please enter a valid email address.",
        });
      }

      // Check Admin first, then Student
      let account = await Admin.findOne({ email });
      let role = "admin";

      if (!account) {
        account = await User.findOne({ email });
        role = "student";
      }

      // Generic response for security
      const successMessage =
        "If this email is registered, a password reset link has been sent.";

      if (!account) {
        return res.status(200).json({
          message: successMessage,
        });
      }

      // Check frontend URL
      const frontendUrl = process.env.FRONTEND_URL;

      if (!frontendUrl) {
        throw new Error("FRONTEND_URL is not configured.");
      }

      // Generate secure reset token
      const resetToken = crypto.randomBytes(32).toString("hex");

      // Hash token before storing in database
      const tokenHash = crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");

      // Remove previous reset tokens
      await PasswordReset.deleteMany({
        email,
        role,
      });

      // Save new reset token (15 minutes expiry)
      await PasswordReset.create({
        email,
        role,
        tokenHash,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      });

      // Create reset link
      const resetLink =
        `${frontendUrl.replace(/\/+$/, "")}/reset-password/${resetToken}`;

      // Send reset email
      try {
        await transporter.sendMail({
          from: process.env.GMAIL_USER,
          to: email,
          subject: "UKS Password Reset",

          html: `
            <div style="font-family: Arial, sans-serif; padding: 20px; color: #444;">

              <h2 style="color: #5c4030;">
                UKS Password Reset
              </h2>

              <p>
                You requested to reset your UKS account password.
              </p>

              <p>
                Click the button below to create a new password:
              </p>

              <a
                href="${resetLink}"
                style="
                  display: inline-block;
                  padding: 12px 20px;
                  background: #8b5e3c;
                  color: white;
                  text-decoration: none;
                  border-radius: 6px;
                "
              >
                Reset Password
              </a>

              <p style="margin-top: 20px;">
                This link expires in 15 minutes.
              </p>

              <p>
                If you did not request this password reset,
                please ignore this email.
              </p>

              <p>
                Regards,<br />
                UKS Team
              </p>

            </div>
          `,
        });
      } catch (mailError) {
        await PasswordReset.deleteMany({
          email,
          role,
        });

        throw mailError;
      }

      return res.status(200).json({
        message: successMessage,
      });

    } catch (error) {
      console.error("Forgot password error:", error);

      return res.status(500).json({
        message: "Unable to process password reset request.",
      });
    }
  }
);


// ==================== RESET PASSWORD ====================

router.post(
  "/reset-password",
  resetPasswordLimiter,
  async (req, res) => {
    try {
      const token = String(req.body.token || "");
      const password = req.body.password;
      const confirmPassword = req.body.confirmPassword;

      // Validate reset token
      if (!/^[a-f0-9]{64}$/i.test(token)) {
        return res.status(400).json({
          message: "Invalid or expired reset link.",
        });
      }

      // Validate new password
      if (
        typeof password !== "string" ||
        password.length < 8 ||
        Buffer.byteLength(password, "utf8") > 72
      ) {
        return res.status(400).json({
          message:
            "Password must be at least 8 characters and at most 72 UTF-8 bytes.",
        });
      }

      // Confirm password
      if (
        typeof confirmPassword !== "string" ||
        password !== confirmPassword
      ) {
        return res.status(400).json({
          message: "Passwords do not match.",
        });
      }

      // Hash received token
      const tokenHash = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

      // Find valid reset token
      const resetRecord = await PasswordReset.findOne({
        tokenHash,
        expiresAt: { $gt: new Date() },
      });

      if (!resetRecord) {
        return res.status(400).json({
          message: "Invalid or expired reset link.",
        });
      }

      // Select Admin or Student model
      const AccountModel =
        resetRecord.role === "admin" ? Admin : User;

      // Find account
      const account = await AccountModel.findOne({
        email: resetRecord.email,
      });

      if (!account) {
        await PasswordReset.deleteOne({
          _id: resetRecord._id,
        });

        return res.status(400).json({
          message: "Invalid or expired reset link.",
        });
      }

      // Hash and update new password
      account.password = await bcrypt.hash(password, 12);

      await account.save();

      // Delete reset token after successful password change
      await PasswordReset.deleteMany({
        email: resetRecord.email,
        role: resetRecord.role,
      });

      return res.status(200).json({
        message: "Password reset successful. Please log in.",
      });

    } catch (error) {
      console.error("Reset password error:", error);

      return res.status(500).json({
        message: "Unable to reset password.",
      });
    }
  }
);
// ==================== COMMON LOGIN ====================
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!validator.isEmail(normalizedEmail)) {
      return res.status(400).json({
        message: "Please enter a valid email address",
      });
    }

    // First check Admin collection
    let account = await Admin.findOne({
      email: normalizedEmail,
    }).select("+password");

    let role = "admin";

    // If Admin not found, check Student collection
    if (!account) {
      account = await User.findOne({
        email: normalizedEmail,
      }).select("+password");

      role = "student";
    }

    if (!account) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const isPasswordValid = await bcrypt.compare(
      password,
      account.password
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    // Admin must be Active
    if (role === "admin" && account.status !== "Active") {
      return res.status(403).json({
        message: "Admin account is not active",
      });
    }

    // Student can login when Pending or Active
    
    if (
      role === "student" &&
      account.status === "Rejected"
    ) {
      return res.status(403).json({
        message: "Your account is rejected",
      });
    }

    // Generate JWT
    const token = jwt.sign(
      {
        id: account._id.toString(),
        role,
        ...(role === "student" ? { userId: account.id } : {}),
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    return res.status(200).json({
      message: "Login successful",
      token,
      user: {
        _id: account._id,
        ...(role === "student" ? { id: account.id } : {}),
        name: account.name,
        email: account.email,
        role,
        is_admin: role === "admin" ? 1 : 0,
        status: account.status,
        ...(role === "student"
          ? {
            email_verified_at: account.email_verified_at,
            application_status: account.application_status,
          }
          : {}),
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Server error during login",
    });
  }
});

export default router;
