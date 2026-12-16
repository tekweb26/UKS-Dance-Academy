
import mongoose from "mongoose";

const feePaymentSchema = new mongoose.Schema(
    {
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },

        feeRecord: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "FeeRecord",
            required: true,
        },

        paymentType: {
            type: String,
            enum: [
                "Monthly",
                "Quarterly",
                "Registration",
                "Examination",
                "Other",
            ],
            required: true,
        },

        description: {
            type: String,
            trim: true,
            default: "",
            maxlength: 300,
        },

        amount: {
            type: Number,
            required: true,
            min: 1,
        },

        paymentDate: {
            type: Date,
            default: Date.now,
        },

        paymentMode: {
            type: String,
            enum: ["Cash", "UPI", "Bank Transfer", "Razorpay"],
            required: true,
        },

        transactionId: {
            type: String,
            trim: true,
            default: "",
        },

        remarks: {
            type: String,
            trim: true,
            default: "",
        },

        status: {
            type: String,
            enum: ["Pending", "Verified", "Rejected", "Failed"],
            default: "Pending",
            index: true,
        },

        verifiedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Admin",
            default: null,
        },

        verifiedAt: {
            type: Date,
            default: null,
        },

        verificationNote: {
            type: String,
            trim: true,
            default: "",
            maxlength: 500,
        },
    },
    { timestamps: true }
);

const FeePayment =
    mongoose.models.FeePayment ||
    mongoose.model("FeePayment", feePaymentSchema);

export default FeePayment;
