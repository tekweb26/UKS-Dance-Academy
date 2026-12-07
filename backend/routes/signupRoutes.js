
import express from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import validator from "validator";

import User from "../models/User.js";
import SignupOtp from "../models/SignupOtp.js";
import transporter from "../utils/mailer.js";

const router = express.Router();

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

router.use(otpLimiter);

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function hashOtp(email, otp) {
  return crypto
    .createHmac("sha256", process.env.OTP_SECRET)
    .update(`${email}:${otp}`)
    .digest("hex");
}

async function sendOtpEmail(email, otp) {
  await transporter.sendMail({
    from: process.env.GMAIL_USER,
    to: email,
    subject: "UKS Email Verification OTP",
    text: `Your UKS OTP is ${otp}. It expires in 5 minutes. Do not share it with anyone.`,
  });
}

// 1. Send OTP
router.post("/send-otp", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || "");
    const confirmPassword = String(
      req.body.confirmPassword || ""
    );

    if (!name || name.length > 100) {
      return res.status(400).json({
        message: "Please enter a valid name.",
      });
    }

    if (!validator.isEmail(email)) {
      return res.status(400).json({
        message: "Please enter a valid email.",
      });
    }

    if (
      password.length < 8 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        message: "Password must be at least 8 characters and at most 72 UTF-8 bytes.",
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match.",
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        message: "Email is already registered.",
      });
    }

    const now = new Date();

    let pending = await SignupOtp.findOne({ email })
      .select("+passwordHash +otpHash");

    if (
      pending?.lastSentAt &&
      now.getTime() - pending.lastSentAt.getTime() < 60000
    ) {
      return res.status(429).json({
        message: "Wait 60 seconds before requesting another OTP.",
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const passwordHash = await bcrypt.hash(password, 12);

    if (!pending) {
      pending = new SignupOtp({
        email,
        name,
        passwordHash,
        otpHash: hashOtp(email, otp),
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
        lastSentAt: now,
        attempts: 0,
      });
    } else {
      pending.name = name;
      pending.passwordHash = passwordHash;
      pending.otpHash = hashOtp(email, otp);
      pending.expiresAt = new Date(Date.now() + 5 * 60 * 1000);
      pending.lastSentAt = now;
      pending.attempts = 0;
    }

    await pending.save();

    try {
      await sendOtpEmail(email, otp);
    } catch (mailError) {
      await SignupOtp.deleteOne({ email });
      console.error("Email sending failed:", mailError.message);

      return res.status(502).json({
        message: "OTP email could not be sent. Check Gmail settings.",
      });
    }

    return res.json({
      message: "OTP sent. Check your inbox.",
    });
  } catch (error) {
    console.error("Send OTP error:", error.message);

    return res.status(500).json({
      message: "Signup request failed.",
    });
  }
});

// 2. Verify OTP and register user
router.post("/verify-otp", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || "").trim();

    if (!validator.isEmail(email) || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        message: "Enter a valid email and six-digit OTP.",
      });
    }

    const pending = await SignupOtp.findOne({ email })
      .select("+passwordHash +otpHash");

    if (!pending) {
      return res.status(400).json({
        message: "Signup request not found. Request a new OTP.",
      });
    }

    if (pending.expiresAt.getTime() <= Date.now()) {
      await SignupOtp.deleteOne({ email });

      return res.status(400).json({
        message: "OTP expired. Please sign up again.",
      });
    }

    if (pending.attempts >= 5) {
      await SignupOtp.deleteOne({ email });

      return res.status(429).json({
        message: "Too many incorrect attempts. Sign up again.",
      });
    }

    const expected = hashOtp(email, otp);

    const valid =
      typeof pending.otpHash === "string" &&
      /^[a-f0-9]{64}$/i.test(pending.otpHash) &&
      crypto.timingSafeEqual(
        Buffer.from(expected, "hex"),
        Buffer.from(pending.otpHash, "hex")
      );

    if (!valid) {
      pending.attempts += 1;
      await pending.save();

      return res.status(400).json({
        message: "Incorrect OTP.",
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      await SignupOtp.deleteOne({ email });

      return res.status(409).json({
        message: "Email is already registered.",
      });
    }

    const user = new User({
      name: pending.name,
      email: pending.email,
      password: pending.passwordHash,
      is_admin: 0,
      status:"Pending",
      application_status: "NotSubmitted",
      email_verified_at: new Date(),
    });

    await user.save();
    await SignupOtp.deleteOne({ email });

    return res.status(201).json({
      message: "Signup successful. You can now log in.",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        status: user.status,
        application_status: user.application_status,
      },
    });
  } catch (error) {
    console.error("Verify OTP error:", error.message);

    return res.status(500).json({
      message: "OTP verification failed.",
    });
  }
});

export default router;
