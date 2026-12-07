
import mongoose from "mongoose";

const signupOtpSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },

  name: {
    type: String,
    required: true,
  },

  passwordHash: {
    type: String,
    required: true,
    select: false,
  },

  otpHash: {
    type: String,
    required: true,
    select: false,
  },

  expiresAt: {
    type: Date,
    required: true,
    index: { expires: 0 },
  },

  lastSentAt: {
    type: Date,
    required: true,
  },

  attempts: {
    type: Number,
    default: 0,
  },
});

export default mongoose.model("SignupOtp", signupOtpSchema);
