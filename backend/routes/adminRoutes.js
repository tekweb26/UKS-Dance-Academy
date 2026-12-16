
import express from "express";
import Application from "../models/Application.js";
import User from "../models/User.js";
import adminAuth from "../middleware/adminAuth.js";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import Admin from "../models/Admin.js";
import Batch from "../models/Batch.js";
import Branch from "../models/Branch.js";
import BatchEnrollment from "../models/BatchEnrollment.js";
import StudentProfile from "../models/StudentProfile.js";
import StudentExamHistory from "../models/StudentExamHistory.js";
import FeeRecord from "../models/FeeRecord.js";

const router = express.Router();

router.use(adminAuth);

// ==================== HELPERS ====================

function cleanText(value) {
    return typeof value === "string" ? value.trim() : "";
}

const allowedDanceStyles = [
    "Kathak",
    "Bharatanatyam",
    "Odissi",
];

const allowedExams = [
    "Prarambhik",
    "Praveshika Pratham",
    "Praveshika Purna",
    "Madhyama Pratham",
    "Madhyama Purna",
    "Visharad Pratham",
    "Visharad Purna",
];

function getCalendarPeriod(feeType, date = new Date()) {
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();

    let periodStart;
    let periodEnd;

    if (feeType === "Monthly") {
        periodStart = new Date(Date.UTC(year, month, 1));
        periodEnd = new Date(Date.UTC(year, month + 1, 0));
    } else {
        const quarterStartMonth = Math.floor(month / 3) * 3;

        periodStart = new Date(
            Date.UTC(year, quarterStartMonth, 1)
        );

        periodEnd = new Date(
            Date.UTC(year, quarterStartMonth + 3, 0)
        );
    }

    return { periodStart, periodEnd };
}

function getHistorySnapshot(application) {
    return {
        user: application.user,
        originalApplicationId: application._id,

        fullName: application.fullName,
        dob: application.dob,
        email: application.email,
        maritalStatus: application.maritalStatus,
        phone: application.phone,

        fatherName: application.fatherName,
        motherName: application.motherName,

        permanentAddress: application.permanentAddress,
        currentAddress: application.currentAddress,

        program: application.program,
        danceStyle: application.danceStyle,
        examYear: application.examYear,
        batchName: application.batchName,
        branch: application.branch,

        feeType: application.feeType,
        description: application.description || "",
        termsAccepted: application.termsAccepted,

        submittedAt: application.createdAt || new Date(),
    };
}

// ==================== ADD APPLICANT BY ADMIN ====================
// Creates User + Pending Application + Pending Exam History.
// StudentProfile and BatchEnrollment are created only after approval.

router.post("/students", async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const {
            fullName,
            dob,
            email,
            password,
            maritalStatus,
            phone,
            fatherName,
            motherName,
            permanentAddress,
            currentAddress,
            batchName,
            danceStyle,
            examYear,
            branch,
            feeType,
            description,
            termsAccepted,
        } = req.body || {};

        const normalizedEmail = cleanText(email).toLowerCase();
        const normalizedPhone = cleanText(phone).replace(/\D/g, "");

        const requiredFields = {
            fullName,
            dob,
            email,
            password,
            maritalStatus,
            phone,
            fatherName,
            motherName,
            permanentAddress,
            currentAddress,
            batchName,
            danceStyle,
            examYear,
            branch,
            feeType,
        };

        for (const [field, value] of Object.entries(requiredFields)) {
            if (!String(value || "").trim()) {
                return res.status(400).json({
                    success: false,
                    message: `${field} is required.`,
                });
            }
        }

        if (cleanText(fullName).length > 100) {
            return res.status(400).json({
                success: false,
                message: "Student name cannot exceed 100 characters.",
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address.",
            });
        }

        if (String(password).length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters.",
            });
        }

        if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid 10-digit Indian mobile number.",
            });
        }

        const birthDate = new Date(`${dob}T00:00:00.000Z`);

        if (
            Number.isNaN(birthDate.getTime()) ||
            birthDate.toISOString().slice(0, 10) !== dob ||
            birthDate >= new Date(
                `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid date of birth.",
            });
        }

        if (!["Single", "Married"].includes(maritalStatus)) {
            return res.status(400).json({
                success: false,
                message: "Invalid marital status.",
            });
        }

        if (!allowedDanceStyles.includes(danceStyle)) {
            return res.status(400).json({
                success: false,
                message: "Invalid dance style.",
            });
        }

        if (!allowedExams.includes(examYear)) {
            return res.status(400).json({
                success: false,
                message: "Invalid exam name.",
            });
        }

        if (!["Monthly", "Quarterly"].includes(feeType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid fee type.",
            });
        }

        if (String(termsAccepted) !== "true") {
            return res.status(400).json({
                success: false,
                message: "Please accept the Terms and Conditions.",
            });
        }

        if (cleanText(description).length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Description cannot exceed 2000 characters.",
            });
        }

        const selectedBranch = await Branch.findOne({
            branch_name: cleanText(branch),
            $or: [
                { status: "Active" },
                { status: { $exists: false } },
            ],
        });

        if (!selectedBranch) {
            return res.status(400).json({
                success: false,
                message: "Selected branch is invalid or inactive.",
            });
        }

        const selectedBatch = await Batch.findOne({
            batchName: cleanText(batchName),
            danceStyle,
            branch: selectedBranch.branch_name,
            status: "Active",
        });

        if (!selectedBatch) {
            return res.status(400).json({
                success: false,
                message: "Selected batch is invalid or inactive.",
            });
        }

        const [existingUser, existingAdmin] = await Promise.all([
            User.findOne({ email: normalizedEmail }),
            Admin.findOne({ email: normalizedEmail }),
        ]);

        if (existingUser || existingAdmin) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists.",
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        let createdUser;
        let createdApplication;

        await session.withTransaction(async () => {
            const [newUser] = await User.create(
                [{
                    name: cleanText(fullName),
                    email: normalizedEmail,
                    password: hashedPassword,
                    is_admin: 0,
                    status: "Pending",
                    application_status: "Pending",
                }],
                { session }
            );

            createdUser = newUser;

            const [newApplication] = await Application.create(
                [{
                    user: newUser._id,
                    fullName: cleanText(fullName),
                    dob,
                    email: normalizedEmail,
                    maritalStatus,
                    phone: normalizedPhone,
                    fatherName: cleanText(fatherName),
                    motherName: cleanText(motherName),
                    permanentAddress: cleanText(permanentAddress),
                    currentAddress: cleanText(currentAddress),
                    program: danceStyle,
                    batchName: cleanText(batchName),
                    danceStyle,
                    examYear,
                    branch: selectedBranch.branch_name,
                    feeType,
                    description: cleanText(description),
                    termsAccepted: true,
                    applicationStatus: "Pending",
                }],
                { session }
            );

            createdApplication = newApplication;

            await StudentExamHistory.create(
                [{
                    ...getHistorySnapshot(newApplication),
                    applicationStatus: "Pending",
                }],
                { session }
            );
        });

        return res.status(201).json({
            success: true,
            message: "Applicant added successfully. Application is pending approval.",
            student: {
                _id: createdUser._id,
                id: createdUser.id,
                name: createdUser.name,
                email: createdUser.email,
                status: createdUser.status,
                application_status: createdUser.application_status,
            },
            applicationId: createdApplication._id,
        });

    } catch (error) {
        console.error("Admin add applicant error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This student or exam application already exists.",
            });
        }

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to add applicant.",
        });

    } finally {
        await session.endSession();
    }
});

// ==================== ADMIN DASHBOARD STATS ====================

router.get("/stats", async (req, res) => {
    try {
        const [
            totalStudents,
            pendingApplications,
            activeStudents,
            rejectedApplications,
        ] = await Promise.all([
            User.countDocuments({
                is_admin: 0,
                application_status: "Approved",
            }),

            Application.countDocuments({
                applicationStatus: "Pending",
            }),

            User.countDocuments({
                is_admin: 0,
                application_status: "Approved",
                status: "Active",
            }),

            Application.countDocuments({
                applicationStatus: "Rejected",
            }),
        ]);

        return res.status(200).json({
            success: true,
            stats: {
                totalStudents,
                pendingApplications,
                activeStudents,
                rejectedApplications,
            },
        });

    } catch (error) {
        console.error("Dashboard stats error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch dashboard statistics.",
        });
    }
});

// ==================== GET ALL APPLICATIONS ====================

router.get("/applications", async (req, res) => {
    try {
        const applications = await Application.find()
            .populate("user", "name email status application_status")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: applications.length,
            applications,
        });

    } catch (error) {
        console.error("Get applications error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch applications.",
        });
    }
});

// ==================== GET SINGLE APPLICATION ====================

router.get("/applications/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid application ID.",
            });
        }

        const application = await Application.findById(req.params.id)
            .populate("user", "name email status application_status");

        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Application not found.",
            });
        }

        return res.status(200).json({
            success: true,
            application,
        });

    } catch (error) {
        console.error("Get application error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch application.",
        });
    }
});

// ==================== EDIT PENDING APPLICATION ====================
// This does not edit StudentProfile or an approved student's profile.

router.put("/applications/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid application ID.",
            });
        }

        const application = await Application.findById(req.params.id);

        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Application not found.",
            });
        }

        if (application.applicationStatus !== "Pending") {
            return res.status(400).json({
                success: false,
                message: "Only pending applications can be edited here.",
            });
        }

        const fields = [
            "fullName",
            "dob",
            "email",
            "maritalStatus",
            "phone",
            "fatherName",
            "motherName",
            "permanentAddress",
            "currentAddress",
            "program",
            "batchName",
            "danceStyle",
            "examYear",
            "branch",
            "feeType",
            "description",
        ];

        for (const field of fields) {
            if (req.body[field] !== undefined) {
                application[field] = cleanText(req.body[field]);
            }
        }

        application.email = cleanText(application.email).toLowerCase();
        application.phone = cleanText(application.phone).replace(/\D/g, "");

        if (
            !application.fullName ||
            application.fullName.length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid student name.",
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(application.email)) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid email address.",
            });
        }

        if (!/^[6-9]\d{9}$/.test(application.phone)) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid 10-digit mobile number.",
            });
        }

        if (!["Single", "Married"].includes(application.maritalStatus)) {
            return res.status(400).json({
                success: false,
                message: "Invalid marital status.",
            });
        }

        if (!allowedDanceStyles.includes(application.danceStyle)) {
            return res.status(400).json({
                success: false,
                message: "Invalid dance style.",
            });
        }

        if (
            application.program !== application.danceStyle ||
            !allowedExams.includes(application.examYear)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid program or exam name.",
            });
        }

        if (!["Monthly", "Quarterly"].includes(application.feeType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid fee type.",
            });
        }

        const dobDate = new Date(`${application.dob}T00:00:00.000Z`);

        if (
            Number.isNaN(dobDate.getTime()) ||
            dobDate.toISOString().slice(0, 10) !== application.dob ||
            dobDate >= new Date(
                `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid date of birth.",
            });
        }

        if (cleanText(application.description).length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Description cannot exceed 2000 characters.",
            });
        }

        const selectedBranch = await Branch.findOne({
            branch_name: application.branch,
            $or: [
                { status: "Active" },
                { status: { $exists: false } },
            ],
        });

        if (!selectedBranch) {
            return res.status(400).json({
                success: false,
                message: "Selected branch is invalid or inactive.",
            });
        }

        const selectedBatch = await Batch.findOne({
            batchName: application.batchName,
            danceStyle: application.danceStyle,
            branch: selectedBranch.branch_name,
            status: "Active",
        });

        if (!selectedBatch) {
            return res.status(400).json({
                success: false,
                message: "Selected batch is invalid or inactive.",
            });
        }

        const existingUser = await User.findOne({
            email: application.email,
            _id: { $ne: application.user },
        });

        const existingAdmin = await Admin.findOne({
            email: application.email,
        });

        if (existingUser || existingAdmin) {
            return res.status(409).json({
                success: false,
                message: "This email is already registered.",
            });
        }

        const session = await mongoose.startSession();

        try {
            await session.withTransaction(async () => {
                await application.save({ session });

                // Keep the pending history snapshot in sync with its application.
                await StudentExamHistory.findOneAndUpdate(
                    {
                        originalApplicationId: application._id,
                        user: application.user,
                    },
                    {
                        $set: {
                            ...getHistorySnapshot(application),
                            applicationStatus: "Pending",
                        },
                    },
                    {
                        session,
                        runValidators: true,
                    }
                );

                // Update login account fields only for a pending applicant.
                await User.findByIdAndUpdate(
                    application.user,
                    {
                        $set: {
                            name: application.fullName,
                            email: application.email,
                        },
                    },
                    { session, runValidators: true }
                );
            });
        } finally {
            await session.endSession();
        }

        return res.status(200).json({
            success: true,
            message: "Pending application updated successfully.",
            application,
        });

    } catch (error) {
        console.error("Edit application error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "This email or exam application already exists.",
            });
        }

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update application.",
        });
    }
});

// ==================== APPROVE / REJECT APPLICATION ====================

router.patch("/applications/:id/review", async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const { status, remarks } = req.body || {};
        const cleanRemarks = cleanText(remarks);

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid application ID.",
            });
        }

        if (!["Approved", "Rejected"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be Approved or Rejected.",
            });
        }

        if (status === "Rejected" && !cleanRemarks) {
            return res.status(400).json({
                success: false,
                message: "Please enter a rejection reason.",
            });
        }

        if (cleanRemarks.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Remarks cannot exceed 2000 characters.",
            });
        }

        let result = null;

        await session.withTransaction(async () => {
            const application = await Application.findById(
                req.params.id
            ).session(session);

            if (!application) {
                result = {
                    status: 404,
                    message: "Application not found.",
                };
                return;
            }

            if (application.applicationStatus !== "Pending") {
                result = {
                    status: 400,
                    message: "This application has already been reviewed.",
                };
                return;
            }

            const student = await User.findById(
                application.user
            ).session(session);

            if (!student || Number(student.is_admin) === 1) {
                result = {
                    status: 404,
                    message: "Student account not found.",
                };
                return;
            }

            const reviewedAt = new Date();

            // Find the history created when the application was submitted.
            // Upsert is a fallback for older applications without history.
            if (status === "Approved") {
                if (!["Monthly", "Quarterly"].includes(application.feeType)) {
                    result = {
                        status: 400,
                        message: "Invalid application fee type.",
                    };
                    return;
                }

                const selectedBatch = await Batch.findOne({
                    batchName: application.batchName,
                    danceStyle: application.danceStyle,
                    branch: application.branch,
                    status: "Active",
                }).session(session);

                if (!selectedBatch) {
                    result = {
                        status: 400,
                        message: "Selected batch is unavailable.",
                    };
                    return;
                }

                const monthlyFee = Number(selectedBatch.monthlyFee);

                if (!Number.isFinite(monthlyFee) || monthlyFee < 0) {
                    result = {
                        status: 400,
                        message: "Invalid batch monthly fee.",
                    };
                    return;
                }

                const activeEnrollment = await BatchEnrollment.findOne({
                    student: student._id,
                    status: "Active",
                }).session(session);

                // Existing students keep their current active enrollment.
                // Only first-time students receive a new enrollment and initial FeeRecord.
                if (!activeEnrollment) {
                    const activeCount = await BatchEnrollment.countDocuments({
                        batch: selectedBatch._id,
                        status: "Active",
                    }).session(session);

                    if (activeCount >= selectedBatch.maxStudents) {
                        result = {
                            status: 400,
                            message: "Selected batch is full.",
                        };
                        return;
                    }
                }

                // Create StudentProfile only for first-time profile creation.
                const existingProfile = await StudentProfile.findOne({
                    user: student._id,
                }).session(session);

                if (!existingProfile) {
                    await StudentProfile.create(
                        [{
                            user: student._id,
                            dob: application.dob,
                            maritalStatus: application.maritalStatus,
                            phone: application.phone,
                            fatherName: application.fatherName,
                            motherName: application.motherName,
                            permanentAddress: application.permanentAddress,
                            currentAddress: application.currentAddress,
                        }],
                        { session }
                    );
                }

                // Update the existing history instead of creating a duplicate.
                await StudentExamHistory.findOneAndUpdate(
                    {
                        originalApplicationId: application._id,
                        user: student._id,
                    },
                    {
                        $set: {
                            ...getHistorySnapshot(application),
                            applicationStatus: "Approved",
                            reviewedBy: req.user._id,
                            reviewedAt,
                            reviewRemarks: cleanRemarks,
                        },
                    },
                    {
                        upsert: true,
                        new: true,
                        session,
                        runValidators: true,
                        setDefaultsOnInsert: true,
                    }
                );

                if (!activeEnrollment) {
                    const feeType = application.feeType;

                    const feeAmount =
                        feeType === "Monthly"
                            ? monthlyFee
                            : monthlyFee * 3;

                    const { periodStart, periodEnd } =
                        getCalendarPeriod(feeType);

                    // Reactivate an old enrollment in this same batch if present.
                    let enrollment = await BatchEnrollment.findOne({
                        batch: selectedBatch._id,
                        student: student._id,
                    }).session(session);

                    if (enrollment) {
                        enrollment.feeType = feeType;
                        enrollment.feeAmount = feeAmount;
                        enrollment.status = "Active";

                        await enrollment.save({ session });
                    } else {
                        const [newEnrollment] = await BatchEnrollment.create(
                            [{
                                batch: selectedBatch._id,
                                student: student._id,
                                feeType,
                                feeAmount,
                                status: "Active",
                            }],
                            { session }
                        );

                        enrollment = newEnrollment;
                    }

                    // Do not create a duplicate FeeRecord for the same period.
                    const existingFeeRecord = await FeeRecord.findOne({
                        batchEnrollment: enrollment._id,
                        periodStart,
                        periodEnd,
                    }).session(session);

                    if (!existingFeeRecord) {
                        await FeeRecord.create(
                            [{
                                batchEnrollment: enrollment._id,
                                student: student._id,
                                batch: selectedBatch._id,
                                feeType,
                                periodStart,
                                periodEnd,
                                totalAmount: feeAmount,
                                paidAmount: 0,
                                balanceAmount: feeAmount,
                                reservedAmount: 0,
                                description: `${feeType} fee`,
                                dueDate: periodStart,
                                status: "Pending",
                            }],
                            { session }
                        );
                    }
                }

                student.status = "Active";
                student.application_status = "Approved";

            } else {
                // REJECTION
                await StudentExamHistory.findOneAndUpdate(
                    {
                        originalApplicationId: application._id,
                        user: student._id,
                    },
                    {
                        $set: {
                            ...getHistorySnapshot(application),
                            applicationStatus: "Rejected",
                            reviewedBy: req.user._id,
                            reviewedAt,
                            reviewRemarks: cleanRemarks,
                        },
                    },
                    {
                        upsert: true,
                        new: true,
                        session,
                        runValidators: true,
                        setDefaultsOnInsert: true,
                    }
                );

                // Do not downgrade an already approved student's account
                // just because a later exam application was rejected.
                if (student.application_status !== "Approved") {
                    student.application_status = "Rejected";
                    student.status = "Rejected";
                }
            }

            application.applicationStatus = status;
            application.reviewedBy = req.user._id;
            application.reviewedAt = reviewedAt;
            application.reviewRemarks = cleanRemarks;

            await application.save({ session });
            await student.save({ session });

            result = {
                status: 200,
                message:
                    status === "Approved"
                        ? "Application approved successfully."
                        : "Application rejected successfully.",
            };
        });

        if (result?.status !== 200) {
            return res.status(result?.status || 500).json({
                success: false,
                message: result?.message || "Application review failed.",
            });
        }

        return res.status(200).json({
            success: true,
            message: result.message,
        });

    } catch (error) {
        console.error("Application review error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Duplicate enrollment or fee record detected.",
            });
        }

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to review application.",
        });

    } finally {
        await session.endSession();
    }
});

// ==================== DELETE APPLICATION ====================
// Deletes only Application. StudentExamHistory is preserved.

router.delete("/applications/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid application ID.",
            });
        }

        const application = await Application.findById(req.params.id);

        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Application not found.",
            });
        }

        await Application.findByIdAndDelete(req.params.id);

        return res.status(200).json({
            success: true,
            message: "Application deleted. Student account, exam history, enrollment and fee records are preserved.",
        });

    } catch (error) {
        console.error("Delete application error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete application.",
        });
    }
});

export default router;
