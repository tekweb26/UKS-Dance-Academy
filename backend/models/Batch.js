
import mongoose from "mongoose";

const batchSchema = new mongoose.Schema(
  {
    batchName: {
      type: String,
      required: true,
      trim: true,
    },

    danceStyle: {
      type: String,
      enum: ["Kathak", "Bharatanatyam", "Odissi"],
      required: true,
    },

    branch: {
      type: String,
      required: true,
      trim: true,
    },

    teacherName: {
      type: String,
      required: true,
      trim: true,
    },

    teacherPhone: {
      type: String,
      required: true,
      match: /^[6-9]\d{9}$/,
    },

    monthlyFee: {
      type: Number,
      required: true,
      min: 0,
    },

    maxStudents: {
      type: Number,
      default: 20,
      min: 1,
    },

    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
    },
  },
  { timestamps: true }
);

const Batch =
  mongoose.models.Batch || mongoose.model("Batch", batchSchema);

export default Batch;
