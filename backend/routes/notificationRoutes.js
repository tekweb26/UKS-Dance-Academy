
import express from "express";
import mongoose from "mongoose";

import Notification from "../models/Notification.js";
import Batch from "../models/Batch.js";
import BatchEnrollment from "../models/BatchEnrollment.js";
import User from "../models/User.js";
import auth from "../middleware/auth.js";
import adminAuth from "../middleware/adminAuth.js";

const router = express.Router();

// =====================================
// ADMIN: SEND APP NOTIFICATION
// =====================================

router.post("/", adminAuth, async (req, res) => {
    try {
        const { title, message, batchId } = req.body;

        if (!title?.trim() || !message?.trim() || !batchId) {
            return res.status(400).json({
                success: false,
                message: "Title, message and batch are required.",
            });
        }

        if (!mongoose.isValidObjectId(batchId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid batch ID.",
            });
        }

        if (title.trim().length > 100) {
            return res.status(400).json({
                success: false,
                message: "Title cannot exceed 100 characters.",
            });
        }

        if (message.trim().length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Message cannot exceed 2000 characters.",
            });
        }

        // Check selected batch
        const batch = await Batch.findOne({
            _id: batchId,
            status: "Active",
        });

        if (!batch) {
            return res.status(404).json({
                success: false,
                message: "Active batch not found.",
            });
        }

        // Find active enrollments
        const enrollments = await BatchEnrollment.find({
            batch: batch._id,
            status: "Active",
        }).select("student");

        const studentIds = enrollments.map(
            (enrollment) => enrollment.student
        );

        if (studentIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No students enrolled in this batch.",
            });
        }

        // Only Active + Approved students receive notifications
        const eligibleStudents = await User.find({
            _id: { $in: studentIds },
            is_admin: 0,
            status: "Active",
            application_status: "Approved",
        }).select("_id");

        const recipientIds = eligibleStudents.map(
            (student) => student._id
        );

        if (recipientIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No active and approved students found in this batch.",
            });
        }

        // Create App Notification
        const notification = await Notification.create({
            title: title.trim(),
            message: message.trim(),
            batch: batch._id,
            notificationType: "App",
            recipients: recipientIds,
            readBy: [],
            sentBy: req.user._id,
            sentAt: new Date(),
            deliveryStatus: "Sent",
        });

        return res.status(201).json({
            success: true,
            message: "App notification sent successfully.",
            recipientCount: recipientIds.length,
            notification,
        });

    } catch (error) {
        console.error("Send notification error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to send notification.",
        });
    }
});

// =====================================
// ADMIN: GET NOTIFICATION HISTORY
// =====================================

router.get("/history", adminAuth, async (req, res) => {
    try {
        const notifications = await Notification.find()
            .populate("batch", "batchName danceStyle branch")
            .populate("sentBy", "name email")
            .sort({ sentAt: -1 });

        return res.status(200).json({
            success: true,
            count: notifications.length,
            notifications,
        });

    } catch (error) {
        console.error("Notification history error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch notification history.",
        });
    }
});

// =====================================
// STUDENT: GET MY NOTIFICATIONS
// =====================================

router.get("/my", auth, async (req, res) => {
    try {
        if (req.role !== "student") {
            return res.status(403).json({
                success: false,
                message: "Student access only.",
            });
        }

        const notifications = await Notification.find({
            recipients: req.user._id,
            deletedBy: { $ne: req.user._id },
        })
            .populate("batch", "batchName danceStyle branch")
            .sort({ sentAt: -1 });

        const result = notifications.map((notification) => {
            const data = notification.toObject();

            data.isRead = notification.readBy.some(
                (id) => String(id) === String(req.user._id)
            );

            return data;
        });

        return res.status(200).json({
            success: true,
            count: result.length,
            notifications: result,
        });

    } catch (error) {
        console.error("Student notifications error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch notifications.",
        });
    }
});
// STUDENT: DELETE ONE NOTIFICATION
router.patch("/:id/delete", auth, async (req, res) => {
    try {
        if (req.role !== "student") {
            return res.status(403).json({
                success: false,
                message: "Student access only.",
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID.",
            });
        }

        const notification = await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                recipients: req.user._id,
            },
            {
                $addToSet: {
                    deletedBy: req.user._id,
                },
            },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification deleted successfully.",
        });
    } catch (error) {
        console.error("Delete notification error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete notification.",
        });
    }
});


// STUDENT: CLEAR ALL MY NOTIFICATIONS
router.patch("/clear-all", auth, async (req, res) => {
    try {
        if (req.role !== "student") {
            return res.status(403).json({
                success: false,
                message: "Student access only.",
            });
        }

        const result = await Notification.updateMany(
            {
                recipients: req.user._id,
                deletedBy: { $ne: req.user._id },
            },
            {
                $addToSet: {
                    deletedBy: req.user._id,
                },
            }
        );

        return res.status(200).json({
            success: true,
            message: "All notifications cleared successfully.",
            deletedCount: result.modifiedCount,
        });
    } catch (error) {
        console.error("Clear notifications error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to clear notifications.",
        });
    }
});


// ADMIN: DELETE ONE NOTIFICATION FOR EVERYONE
router.delete("/:id", adminAuth, async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID.",
            });
        }

        const notification = await Notification.findByIdAndDelete(
            req.params.id
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification deleted for all students.",
        });
    } catch (error) {
        console.error("Admin delete notification error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete notification.",
        });
    }
});


// ADMIN: CLEAR ALL NOTIFICATION HISTORY
router.delete("/history/clear-all", adminAuth, async (req, res) => {
    try {
        const result = await Notification.deleteMany({});

        return res.status(200).json({
            success: true,
            message: "Notification history cleared successfully.",
            deletedCount: result.deletedCount,
        });
    } catch (error) {
        console.error("Admin clear history error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to clear notification history.",
        });
    }
});
// =====================================
// STUDENT: MARK NOTIFICATION AS READ
// =====================================

router.patch("/:id/read", auth, async (req, res) => {
    try {
        if (req.role !== "student") {
            return res.status(403).json({
                success: false,
                message: "Student access only.",
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID.",
            });
        }

        const notification = await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                recipients: req.user._id,
            },
            {
                $addToSet: {
                    readBy: req.user._id,
                },
            },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marked as read.",
        });

    } catch (error) {
        console.error("Mark notification read error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update notification.",
        });
    }
});

export default router;
