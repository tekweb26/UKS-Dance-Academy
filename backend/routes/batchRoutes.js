import express from "express";
import mongoose from "mongoose";

import Batch from "../models/Batch.js";
import BatchEnrollment from "../models/BatchEnrollment.js";
import Application from "../models/Application.js";
import User from "../models/User.js";
import Branch from "../models/Branch.js";
import auth from "../middleware/auth.js";
import adminAuth from "../middleware/adminAuth.js";

const router = express.Router();
// Active batches for Application Form (Admin + Student)
// Active batches for Application Form and Edit Student
router.get("/available", auth, async (req, res) => {
    try {
        const { danceStyle, branch } = req.query;

        const filter = {
            status: "Active",
        };

        if (danceStyle) {
            const allowedStyles = [
                "Kathak",
                "Bharatanatyam",
                "Odissi",
            ];

            if (!allowedStyles.includes(danceStyle)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid dance style",
                });
            }

            filter.danceStyle = danceStyle;
        }

        if (branch) {
            filter.branch = branch.trim();
        }

        const batches = await Batch.find(filter)
            .select("batchName danceStyle branch")
            .sort({ batchName: 1 })
            .lean();

        return res.status(200).json({
            success: true,
            batches,
        });

    } catch (error) {
        console.error("Available batches error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch available batches",
        });
    }
});

router.use(adminAuth);

// Branch list
router.get("/branches", async (req, res) => {
    try {
        const branches = await Branch.find().sort({ id: 1 });

        return res.json({
            success: true,
            branches,
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// All batches with active enrollment count
router.get("/", async (req, res) => {
    try {
        const batches = await Batch.find().sort({ createdAt: -1 }).lean();

        const batchIds = batches.map((batch) => batch._id);

        const counts = await BatchEnrollment.aggregate([
            {
                $match: {
                    batch: { $in: batchIds },
                    status: "Active",
                },
            },
            {
                $group: {
                    _id: "$batch",
                    count: { $sum: 1 },
                },
            },
        ]);

        const countMap = new Map(
            counts.map((item) => [String(item._id), item.count])
        );

        const result = batches.map((batch) => ({
            ...batch,
            studentCount: countMap.get(String(batch._id)) || 0,
        }));

        return res.json({
            success: true,
            batches: result,
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});


// Add batch
router.post("/", async (req, res) => {
    try {
        const {
            batchName,
            danceStyle,
            branch,
            days,
            startTime,
            endTime,
            teacherName,
            teacherPhone,
            feeType,
            monthlyFee,
            quarterlyFee,
            maxStudents,
            status,
        } = req.body;

        if (
            !batchName ||
            !danceStyle ||
            !branch ||
            !Array.isArray(days) ||
            days.length === 0 ||
            !startTime ||
            !endTime ||
            !teacherName ||
            !teacherPhone ||
            !["Monthly", "Quarterly"].includes(feeType)
        ) {
            return res.status(400).json({
                message: "Please fill all required batch details",
            });
        }

        const selectedFee =
            feeType === "Monthly" ? monthlyFee : quarterlyFee;

        if (
            selectedFee === undefined ||
            selectedFee === null ||
            selectedFee === "" ||
            !Number.isFinite(Number(selectedFee)) ||
            Number(selectedFee) < 0
        ) {
            return res.status(400).json({
                message: `Please enter a valid ${feeType} fee`,
            });
        }

        const batch = await Batch.create({
            batchName,
            danceStyle,
            branch,
            days,
            startTime,
            endTime,
            teacherName,
            teacherPhone,
            feeType,
            monthlyFee: feeType === "Monthly" ? Number(monthlyFee) : 0,
            quarterlyFee: feeType === "Quarterly" ? Number(quarterlyFee) : 0,
            maxStudents: Number(maxStudents || 20),
            status: status || "Active",
        });

        return res.status(201).json({
            success: true,
            message: "Batch added successfully",
            batch: {
                ...batch.toObject(),
                studentCount: 0,
            },
        });
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }
});
// Students currently enrolled in a batch
router.get("/:id/students", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({ message: "Invalid batch ID" });
        }

        const enrollments = await BatchEnrollment.find({
            batch: req.params.id,
            status: "Active",
        })
            .populate(
                "student",
                "id name email status application_status"
            )
            .sort({ joinedAt: -1 })
            .lean();

        const validEnrollments = enrollments.filter(
            (item) => item.student
        );

        const studentIds = validEnrollments.map(
            (item) => item.student._id
        );

        const applications = await Application.find({
            user: { $in: studentIds },
            applicationStatus: "Approved",
        })
            .sort({ createdAt: -1 })
            .lean();

        const latestApplication = new Map();

        for (const app of applications) {
            const key = String(app.user);

            if (!latestApplication.has(key)) {
                latestApplication.set(key, app);
            }
        }

        const students = validEnrollments.map((enrollment) => {
            const student = enrollment.student;
            const app = latestApplication.get(String(student._id));

            return {
                enrollmentId: enrollment._id,
                studentId: student._id,
                studentNumber: student.id,
                name: student.name,
                email: student.email,
                phone: app?.phone || "-",
                danceStyle: app?.danceStyle || "-",
                branch: app?.branch || "-",

                // Student account status
                studentStatus: student.status,
                applicationStatus: student.application_status,

                feeType: enrollment.feeType,
                feeAmount: enrollment.feeAmount,
                joinedAt: enrollment.joinedAt,
            };
        });

        return res.json({
            success: true,
            students,
            totalStudents: students.length,
        });

    } catch (error) {
        return res.status(500).json({
            message: error.message,
        });
    }
});
// Students eligible for this batch
router.get("/:id/eligible-students", async (req, res) => {
    try {
        const batch = await Batch.findById(req.params.id);

        if (!batch) {
            return res.status(404).json({
                message: "Batch not found",
            });
        }
        console.log("========== BATCH CHECK ==========");
        console.log("Batch Name:", batch.batchName);
        console.log("Dance Style:", batch.danceStyle);
        console.log("Branch:", batch.branch);

        const allUsers = await User.find({ is_admin: 0 })
            .select("name status application_status");

        console.log("========== USER STATUS CHECK ==========");
        console.log(
            allUsers.map((u) => ({
                name: u.name,
                status: u.status,
                application_status: u.application_status,
            }))
        );

        const allApplications = await Application.find({
            danceStyle: batch.danceStyle,
        })
            .select("user danceStyle branch applicationStatus")
            .lean();

        console.log("========== APPLICATION CHECK ==========");
        console.log(
            allApplications.map((a) => ({
                user: String(a.user),
                danceStyle: a.danceStyle,
                branch: a.branch,
                applicationStatus: a.applicationStatus,
            }))
        );

        // Only active and approved student accounts
        const users = await User.find({
            is_admin: 0,
            status: "Active",
            application_status: "Approved",
        }).select("name email id status application_status");

        const userIds = users.map((user) => user._id);

        // Find approved applications matching this batch
        const applications = await Application.find({
            user: { $in: userIds },
            applicationStatus: "Approved",
            danceStyle: batch.danceStyle,
            branch: batch.branch,
        })
            .sort({ createdAt: -1 })
            .lean();

        // Keep one matching approved application per student
        const applicationMap = new Map();

        for (const app of applications) {
            const key = String(app.user);

            if (!applicationMap.has(key)) {
                applicationMap.set(key, app);
            }
        }

        // Exclude students already enrolled in this batch
        const enrolled = await BatchEnrollment.find({
            batch: batch._id,
            status: "Active",
        }).select("student");

        const enrolledIds = new Set(
            enrolled.map((item) => String(item.student))
        );

        const students = users
            .filter((user) => {
                return (
                    applicationMap.has(String(user._id)) &&
                    !enrolledIds.has(String(user._id))
                );
            })
            .map((user) => {
                const app = applicationMap.get(String(user._id));

                return {
                    _id: user._id,
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    phone: app.phone,
                    danceStyle: app.danceStyle,
                    branch: app.branch,
                    examYear: app.examYear,
                    feeType: batch.feeType,
                    feeAmount:
                        batch.feeType === "Monthly"
                            ? batch.monthlyFee
                            : batch.quarterlyFee,
                };
            });

        return res.json({
            success: true,
            students,
            total: students.length,
        });
    } catch (error) {
        console.error("Eligible students error:", error);

        return res.status(500).json({
            message: error.message,
        });
    }
});
// Add student to batch


router.post("/:id/students", async (req, res) => {
    try {
        const { studentId } = req.body;

        if (
            !mongoose.Types.ObjectId.isValid(req.params.id) ||
            !mongoose.Types.ObjectId.isValid(studentId)
        ) {
            return res.status(400).json({ message: "Invalid batch or student ID" });
        }

        const batch = await Batch.findById(req.params.id);

        if (!batch) {
            return res.status(404).json({ message: "Batch not found" });
        }

        if (batch.status !== "Active") {
            return res.status(400).json({ message: "This batch is inactive" });
        }

        const student = await User.findOne({
            _id: studentId,
            is_admin: 0,
            status: "Active",
            application_status: "Approved",
        });

        if (!student) {
            return res.status(400).json({
                message: "Only active and approved students can be enrolled",
            });
        }

        const latestApplication = await Application.findOne({
            user: student._id,
        }).sort({ createdAt: -1 });

        if (
            !latestApplication ||
            latestApplication.applicationStatus !== "Approved" ||
            latestApplication.danceStyle !== batch.danceStyle ||
            latestApplication.branch !== batch.branch
        ) {
            return res.status(400).json({
                message: "Student's latest approved application must match this batch's dance style and branch",
            });
        }

        const existing = await BatchEnrollment.findOne({
            batch: batch._id,
            student: student._id,
            status: "Active",
        });

        if (existing) {
            return res.status(409).json({
                message: "Student is already enrolled in this batch",
            });
        }

        const studentCount = await BatchEnrollment.countDocuments({
            batch: batch._id,
            status: "Active",
        });

        if (studentCount >= batch.maxStudents) {
            return res.status(400).json({
                message: "This batch has reached its maximum capacity",
            });
        }

        // Fee is selected according to batch feeType
        const feeType = batch.feeType;
        if (!["Monthly", "Quarterly"].includes(batch.feeType)) {
            return res.status(400).json({
                message: "Please select a valid fee type for this batch",
            });
        }
        const feeAmount =
            feeType === "Monthly"
                ? Number(batch.monthlyFee)
                : Number(batch.quarterlyFee);
        if (!Number.isFinite(feeAmount) || feeAmount < 0) {
            return res.status(400).json({
                message: "Invalid batch fee amount",
            });
        }

        const enrollmentData = {
            batch: batch._id,
            student: student._id,
            feeType,
            feeAmount,
            joinedAt: new Date(),
            status: "Active",
        };

        const previousEnrollment = await BatchEnrollment.findOne({
            batch: batch._id,
            student: student._id,
        });

        let enrollment;

        if (previousEnrollment) {
            previousEnrollment.set(enrollmentData);
            enrollment = await previousEnrollment.save();
        } else {
            enrollment = await BatchEnrollment.create(enrollmentData);
        }

        return res.status(201).json({
            success: true,
            message: "Student added to batch successfully",
            enrollment,
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Student is already enrolled in this batch",
            });
        }

        return res.status(400).json({ message: error.message });
    }
});

// Remove student from batch (soft removal)
router.delete("/:id/students/:studentId", async (req, res) => {
    try {
        const enrollment = await BatchEnrollment.findOneAndUpdate(
            {
                batch: req.params.id,
                student: req.params.studentId,
                status: "Active",
            },
            { status: "Inactive" },
            { new: true }
        );

        if (!enrollment) {
            return res.status(404).json({
                message: "Active enrollment not found",
            });
        }

        return res.json({
            success: true,
            message: "Student removed from batch",
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

// Update batch
router.put("/:id", async (req, res) => {
    try {
        const allowedFields = [
            "batchName",
            "danceStyle",
            "branch",
            "days",
            "startTime",
            "endTime",
            "teacherName",
            "teacherPhone",
            "feeType",
            "monthlyFee",
            "quarterlyFee",
            "maxStudents",
            "status",
        ];

        const updates = {};

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field];
            }
        }

        if (updates.monthlyFee !== undefined) {
            updates.monthlyFee = Number(updates.monthlyFee);
        }

        if (updates.quarterlyFee !== undefined) {
            updates.quarterlyFee = Number(updates.quarterlyFee);
        }

        if (updates.maxStudents !== undefined) {
            updates.maxStudents = Number(updates.maxStudents);
        }

        const batch = await Batch.findByIdAndUpdate(
            req.params.id,
            updates,
            { new: true, runValidators: true }
        );

        if (!batch) {
            return res.status(404).json({ message: "Batch not found" });
        }

        return res.json({
            success: true,
            message: "Batch updated successfully",
            batch,
        });
    } catch (error) {
        return res.status(400).json({ message: error.message });
    }
});

// Delete batch and its enrollments
router.delete("/:id", async (req, res) => {
    try {
        const batch = await Batch.findByIdAndDelete(req.params.id);

        if (!batch) {
            return res.status(404).json({ message: "Batch not found" });
        }

        await BatchEnrollment.deleteMany({ batch: batch._id });

        return res.json({
            success: true,
            message: "Batch deleted successfully",
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
});

export default router;