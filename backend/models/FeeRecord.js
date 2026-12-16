
import mongoose from "mongoose";

const feeRecordSchema = new mongoose.Schema(
    {
        batchEnrollment: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "BatchEnrollment",
            required: true,
        },

        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        batch: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Batch",
            required: true,
        },

        feeType: {
            type: String,
            enum: ["Monthly", "Quarterly"],
            required: true,
        },

        periodStart: {
            type: Date,
            required: true,
        },

        periodEnd: {
            type: Date,
            required: true,
        },

        totalAmount: {
            type: Number,
            required: true,
            min: 0,
        },

        paidAmount: {
            type: Number,
            default: 0,
            min: 0,
        },

        balanceAmount: {
            type: Number,
            required: true,
            min: 0,
        },

        reservedAmount: {
            type: Number,
            default: 0,
            min: 0,
        },

        description: {
            type: String,
            trim: true,
            default: "",
        },

        dueDate: {
            type: Date,
            default: null,
        },

        status: {
            type: String,
            enum: ["Pending", "Partial", "Paid", "Overdue"],
            default: "Pending",
        },
    },
    { timestamps: true }
);


feeRecordSchema.index(
    {
        batchEnrollment: 1,
        periodStart: 1,
        periodEnd: 1,
    },
    {
        unique: true,
        partialFilterExpression: {
            periodStart: { $exists: true },
            periodEnd: { $exists: true },
        },
    }
);

const FeeRecord =
    mongoose.models.FeeRecord ||
    mongoose.model("FeeRecord", feeRecordSchema);

export default FeeRecord;
