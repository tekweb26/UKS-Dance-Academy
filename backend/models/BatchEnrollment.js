import mongoose from "mongoose";

const batchEnrollmentSchema = new mongoose.Schema(
    {
        batch: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Batch",
            required: true,
        },
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        feeType: {
            type: String,
            enum: ["Monthly", "Quarterly"],
            required: true,
        },

        feeAmount: {
            type: Number,
            required: true,
            min: 0,
        },
        joinedAt: {
            type: Date,
            default: Date.now,
        },
        status: {
            type: String,
            enum: ["Active", "Inactive"],
            default: "Active",
        },
    },
    { timestamps: true }
);

batchEnrollmentSchema.index(
    { batch: 1, student: 1 },
    { unique: true }
);

export default mongoose.models.BatchEnrollment ||
    mongoose.model("BatchEnrollment", batchEnrollmentSchema);