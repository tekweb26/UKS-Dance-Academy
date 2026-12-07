
import mongoose from "mongoose";

const uploadedFileSchema = new mongoose.Schema(
  {
    data: {
      type: Buffer,
      required: true,
    },
    contentType: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      required: true,
    },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    dob: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },

    maritalStatus: {
      type: String,
      required: true,
      enum: ["Single", "Married"],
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

    program: {
      type: String,
      required: true,
      enum: ["Kathak", "Bharatanatyam","Odissi"],
    },

    batchName: {
      type: String,
      required: true,
      trim: true,
    },

    danceStyle: {
      type: String,
      required: true,
      enum: ["Kathak", "Bharatanatyam", "Odissi"],
    },

    examYear: {
      type: String,
      required: true,
      enum: [
        "Prarambhik",
        "Praveshika Pratham",
        "Praveshika Purna",
        "Madhyama Pratham",
        "Madhyama Purna",
        "Visharad Pratham",
        "Visharad Purna",
      ],
    },

    branch: {
      type: String,
      required: true,
      enum: ["Baner", "Pashan", "Wakad", "Other"],
    },

    description: {
      type: String,
      default: "",
      maxlength: 2000,
    },

    termsAccepted: {
      type: Boolean,
      required: true,
      validate: (value) => value === true,
    },

    photo: {
      type: uploadedFileSchema,
      required: true,
    },

    birthCertificate: {
      type: uploadedFileSchema,
      required: true,
    },

    marriageCertificate: {
      type: uploadedFileSchema,
      required: function () {
        return this.maritalStatus === "Married";
      },
    },

    applicationStatus: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
      index: true,
    },

    // Admin who reviewed the application
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    reviewRemarks: {
      type: String,
      default: "",
      maxlength: 2000,
    },
  },
  { timestamps: true }
);

// One student can apply for different exam years
applicationSchema.index(
  { user: 1, examYear: 1 },
  { unique: true, name: "user_examYear_unique" }
);

applicationSchema.index({ user: 1, createdAt: -1 });

const Application =
  mongoose.models.Application ||
  mongoose.model("Application", applicationSchema);

export default Application;
