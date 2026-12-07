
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

        batch: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Batch",
            required: true,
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

        deliveryStatus: {
            type: String,
            enum: ["Pending", "Sent", "Partial", "Failed"],
            default: "Pending",
        },
    },
    { timestamps: true }
);

export default mongoose.models.Notification ||
    mongoose.model("Notification", notificationSchema);
