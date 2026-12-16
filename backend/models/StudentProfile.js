
import mongoose from "mongoose";

const studentProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    dob: {
      type: String,
      required: true,
    },

    maritalStatus: {
      type: String,
      enum: ["Single", "Married"],
      required: true,
    },

    phone: {
      type: String,
      required: true,
      match: /^[6-9]\d{9}$/,
    },

    fatherName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    motherName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    permanentAddress: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    currentAddress: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true }
);

const StudentProfile =
  mongoose.models.StudentProfile ||
  mongoose.model("StudentProfile", studentProfileSchema);

export default StudentProfile;
