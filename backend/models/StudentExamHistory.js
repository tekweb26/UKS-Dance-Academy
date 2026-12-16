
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

const studentExamHistorySchema = new mongoose.Schema(
  {
    // Student account
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Original Application ID.
    // Intentionally no ref: Application may be deleted.
    originalApplicationId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      unique: true,
    },

    // Personal information snapshot
    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    dob: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    maritalStatus: {
      type: String,
      enum: ["Single", "Married"],
      required: true,
    },

    phone: {
      type: String,
      required: true,
    },

    fatherName: {
      type: String,
      required: true,
    },

    motherName: {
      type: String,
      required: true,
    },

    permanentAddress: {
      type: String,
      required: true,
    },

    currentAddress: {
      type: String,
      required: true,
    },

    // Exam information
    program: {
      type: String,
      required: true,
    },

    danceStyle: {
      type: String,
      required: true,
    },

    examYear: {
      type: String,
      required: true,
    },

    batchName: {
      type: String,
      required: true,
    },

    branch: {
      type: String,
      required: true,
    },

    description: {
      type: String,
      default: "",
    },

    termsAccepted: {
      type: Boolean,
      required: true,
    },

    // Independent document copies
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
      default: undefined,
    },

    // Exam application history
    applicationStatus: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
      index: true,
    },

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
    },

    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

studentExamHistorySchema.index({
  user: 1,
  submittedAt: -1,
});

const StudentExamHistory =
  mongoose.models.StudentExamHistory ||
  mongoose.model("StudentExamHistory", studentExamHistorySchema);

export default StudentExamHistory;
