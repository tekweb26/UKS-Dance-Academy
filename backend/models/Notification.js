
import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },

        message: {
            type: String,
            required: true,
            trim: true,
        },

        // Individual or Batch
        recipientType: {
            type: String,
            enum: ["Individual", "Batch"],
            required: true,
        },

        // For Batch Notification
        batch: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Batch",
            default: null,
        },

        // For Individual Notification
        student: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        notificationType: {
            type: String,
            enum: ["App", "WhatsApp", "Both"],
            default: "App",
            required: true,
        },

        recipients: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],

        readBy: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],

        deletedBy: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],

        sentBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        sentAt: {
            type: Date,
            default: Date.now,
        },

        // Automatic Expiry
        expiresAt: {
            type: Date,
            required: true,
        },

        deliveryStatus: {
            type: String,
            enum: ["Pending", "Sent", "Partial", "Failed"],
            default: "Pending",
        },
    },
    { timestamps: true }
);

// Automatically delete expired notifications
notificationSchema.index(
    { expiresAt: 1 },
    { expireAfterSeconds: 0 }
);

export default mongoose.models.Notification ||
    mongoose.model("Notification", notificationSchema);
