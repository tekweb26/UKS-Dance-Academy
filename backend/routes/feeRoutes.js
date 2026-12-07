
import express from "express";
import mongoose from "mongoose";

import auth from "../middleware/auth.js";
import adminAuth from "../middleware/adminAuth.js";

import FeeRecord from "../models/FeeRecord.js";
import FeePayment from "../models/FeePayment.js";
import BatchEnrollment from "../models/BatchEnrollment.js";

const router = express.Router();


const requireActiveApprovedStudent = (req, res, next) => {
    if (req.role !== "student") {
        return res.status(403).json({
            message: "Student access only.",
        });
    }

    if (
        req.user.status !== "Active" ||
        req.user.application_status !== "Approved"
    ) {
        return res.status(403).json({
            message: "Your account must be Active and Approved to access Fees Management.",
        });
    }

    next();
};


const paymentTypes = [
    "Monthly",
    "Quarterly",
    "Registration",
    "Examination",
    "Other",
];

const paymentModes = [
    "Cash",
    "UPI",
    "Bank Transfer",
    "Razorpay",
];

// =====================================
// ADMIN: CREATE FEE RECORD
// =====================================
router.post("/records", adminAuth, async (req, res) => {
    try {
        const {
            batchEnrollment,
            totalAmount,
            description,
            dueDate,
        } = req.body;

        if (
            !mongoose.Types.ObjectId.isValid(batchEnrollment) ||
            totalAmount === undefined ||
            !Number.isFinite(Number(totalAmount)) ||
            Number(totalAmount) < 0
        ) {
            return res.status(400).json({
                message: "Valid enrollment and fee amount are required.",
            });
        }

        const enrollment = await BatchEnrollment.findById(batchEnrollment);

        if (!enrollment) {
            return res.status(404).json({
                message: "Batch enrollment not found.",
            });
        }

        const feeRecord = await FeeRecord.create({
            batchEnrollment: enrollment._id,
            student: enrollment.student,
            batch: enrollment.batch,
            totalAmount: Number(totalAmount),
            paidAmount: 0,
            balanceAmount: Number(totalAmount),
            description: description?.trim() || "",
            dueDate: dueDate || null,
            status: Number(totalAmount) === 0 ? "Paid" : "Pending",
        });

        return res.status(201).json({
            message: "Fee record created successfully.",
            feeRecord,
        });
    } catch (error) {
        console.error("Create fee record error:", error);

        return res.status(500).json({
            message: "Failed to create fee record.",
        });
    }
});
// =====================================
// ADMIN: CREATE BATCH-WISE FEE RECORDS
// =====================================
router.post("/records/batch", adminAuth, async (req, res) => {
    try {
        const {
            batchId,
            totalAmount,
            description,
            dueDate,
            excludeStudentIds = [],
        } = req.body;

        // Validate Batch ID
        if (!mongoose.Types.ObjectId.isValid(batchId)) {
            return res.status(400).json({
                message: "Valid batch is required.",
            });
        }

        // Validate Fee Amount
        if (
            totalAmount === undefined ||
            !Number.isFinite(Number(totalAmount)) ||
            Number(totalAmount) <= 0
        ) {
            return res.status(400).json({
                message: "Please enter a valid fee amount.",
            });
        }

        // Validate Excluded Student IDs
        if (
            !Array.isArray(excludeStudentIds) ||
            excludeStudentIds.some(
                (id) => !mongoose.Types.ObjectId.isValid(id)
            )
        ) {
            return res.status(400).json({
                message: "Invalid excluded student list.",
            });
        }

        // Validate Due Date
        let parsedDueDate = null;

        if (dueDate) {
            parsedDueDate = new Date(dueDate);

            if (Number.isNaN(parsedDueDate.getTime())) {
                return res.status(400).json({
                    message: "Invalid due date.",
                });
            }
        }

        const feeDescription = description?.trim() || "";

        // Get all Active Enrollments from selected Batch
        const enrollments = await BatchEnrollment.find({
            batch: batchId,
            status: "Active",
            student: { $nin: excludeStudentIds },
        });

        if (enrollments.length === 0) {
            return res.status(404).json({
                message: "No eligible students found in this batch.",
            });
        }

        const enrollmentIds = enrollments.map(
            (enrollment) => enrollment._id
        );

        // Find existing Fee Records to prevent duplicates
        const existingRecords = await FeeRecord.find({
            batchEnrollment: { $in: enrollmentIds },
            description: feeDescription,
            dueDate: parsedDueDate,
        }).select("batchEnrollment");

        const existingEnrollmentIds = new Set(
            existingRecords.map(
                (record) => String(record.batchEnrollment)
            )
        );

        // Remove students who already have this Fee Record
        const newEnrollments = enrollments.filter(
            (enrollment) =>
                !existingEnrollmentIds.has(String(enrollment._id))
        );

        if (newEnrollments.length === 0) {
            return res.status(200).json({
                message: "Fee records already exist for all eligible students.",
                createdCount: 0,
                skippedCount: enrollments.length,
                feeRecords: [],
            });
        }

        // Prepare individual Fee Records
        const feeRecordsData = newEnrollments.map((enrollment) => ({
            batchEnrollment: enrollment._id,
            student: enrollment.student,
            batch: enrollment.batch,
            totalAmount: Number(totalAmount),
            paidAmount: 0,
            balanceAmount: Number(totalAmount),
            reservedAmount: 0,
            description: feeDescription,
            dueDate: parsedDueDate,
            status: "Pending",
        }));

        // Create all Fee Records
        const createdRecords = await FeeRecord.insertMany(
            feeRecordsData
        );

        return res.status(201).json({
            message: "Batch-wise fee records created successfully.",
            createdCount: createdRecords.length,
            skippedCount:
                enrollments.length - createdRecords.length,
            excludedCount: excludeStudentIds.length,
            feeRecords: createdRecords,
        });

    } catch (error) {
        console.error("Batch-wise fee creation error:", error);

        return res.status(500).json({
            message: "Failed to create batch-wise fee records.",
        });
    }
});

// =====================================
// ADMIN: GET ALL FEE RECORDS
// =====================================
router.get("/records", adminAuth, async (req, res) => {
    try {
        const feeRecords = await FeeRecord.find()
            .populate("student", "name email phone status")
            .populate("batch", "batchName danceStyle branch")
            .populate("batchEnrollment")
            .sort({ createdAt: -1 });

        return res.json(feeRecords);
    } catch (error) {
        console.error("Get all fee records error:", error);

        return res.status(500).json({
            message: "Failed to fetch fee records.",
        });
    }
});

// =====================================
// STUDENT: GET OWN FEE RECORDS
// =====================================
router.get("/my-records", auth, requireActiveApprovedStudent, async (req, res) => {
    try {


        const feeRecords = await FeeRecord.find({
            student: req.user._id,
        })
            .populate("batch", "batchName danceStyle branch")
            .sort({ createdAt: -1 });

        return res.json(feeRecords);
    } catch (error) {
        console.error("Get student fee records error:", error);

        return res.status(500).json({
            message: "Failed to fetch your fee records.",
        });
    }
});


// =====================================
// STUDENT: SUBMIT PAYMENT REQUEST
// SECURE TRANSACTION
// =====================================
router.post("/payments/request", auth, requireActiveApprovedStudent, async (req, res) => {
    let session;

    try {
        const {
            feeRecordId,
            paymentType,
            description,
            amount,
            paymentMode,
            transactionId,
            remarks,
        } = req.body;

        if (!mongoose.Types.ObjectId.isValid(feeRecordId)) {
            return res.status(400).json({
                message: "Valid fee record is required.",
            });
        }

        if (!paymentTypes.includes(paymentType)) {
            return res.status(400).json({
                message: "Invalid payment type.",
            });
        }

        if (paymentType === "Other" && !description?.trim()) {
            return res.status(400).json({
                message: "Please enter a description for Other payment.",
            });
        }

        if (
            amount === undefined ||
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0
        ) {
            return res.status(400).json({
                message: "Enter a valid payment amount.",
            });
        }

        if (!paymentModes.includes(paymentMode)) {
            return res.status(400).json({
                message: "Invalid payment mode.",
            });
        }
        if (
            (paymentMode === "UPI" || paymentMode === "Bank Transfer") &&
            !transactionId?.trim()
        ) {
            return res.status(400).json({
                message: "Transaction ID is required for UPI and Bank Transfer.",
            });
        }

        if (paymentMode === "Razorpay") {
            return res.status(400).json({
                message: "Online payment will be enabled after Razorpay integration.",
            });
        }

        session = await mongoose.startSession();

        let createdPayment;

        await session.withTransaction(async () => {
            const feeRecord = await FeeRecord.findOne({
                _id: feeRecordId,
                student: req.user._id,
            }).session(session);

            if (!feeRecord) {
                const error = new Error("Fee record not found.");
                error.statusCode = 404;
                throw error;
            }

            const reservedAmount = Number(feeRecord.reservedAmount || 0);

            const availableBalance =
                Number(feeRecord.balanceAmount) - reservedAmount;

            if (Number(amount) > availableBalance) {
                const error = new Error(
                    `Available payment amount is ₹${Math.max(0, availableBalance)}.`
                );
                error.statusCode = 400;
                throw error;
            }

            feeRecord.reservedAmount =
                reservedAmount + Number(amount);

            const payments = await FeePayment.create(
                [{
                    student: req.user._id,
                    feeRecord: feeRecord._id,
                    paymentType,
                    description: description?.trim() || "",
                    amount: Number(amount),
                    paymentMode,
                    transactionId: transactionId?.trim() || "",
                    remarks: remarks?.trim() || "",
                    status: "Pending",
                }],
                { session }
            );

            await feeRecord.save({ session });

            createdPayment = payments[0];
        });

        return res.status(201).json({
            message: "Payment request submitted. Waiting for admin verification.",
            payment: createdPayment,
        });

    } catch (error) {
        console.error("Payment request error:", error);

        return res.status(error.statusCode || 500).json({
            message: error.statusCode
                ? error.message
                : "Failed to submit payment request.",
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
});


// =====================================
// STUDENT: GET OWN PAYMENT HISTORY
// =====================================
router.get("/payments/my-history", auth, requireActiveApprovedStudent, async (req, res) => {
    try {


        const payments = await FeePayment.find({
            student: req.user._id,
        })
            .populate("feeRecord", "description totalAmount")
            .sort({ createdAt: -1 });

        return res.json(payments);
    } catch (error) {
        console.error("Student payment history error:", error);

        return res.status(500).json({
            message: "Failed to fetch payment history.",
        });
    }
});

// =====================================
// ADMIN: GET ALL PENDING PAYMENT REQUESTS
// =====================================
router.get("/payments/pending", adminAuth, async (req, res) => {
    try {
        const payments = await FeePayment.find({
            status: "Pending",
        })
            .populate("student", "name email phone")
            .populate("feeRecord", "description totalAmount balanceAmount")
            .sort({ createdAt: -1 });

        return res.json(payments);
    } catch (error) {
        console.error("Pending payments error:", error);

        return res.status(500).json({
            message: "Failed to fetch pending payments.",
        });
    }
});


// =====================================
// ADMIN: APPROVE PAYMENT (SECURE TRANSACTION)
// =====================================

router.patch(
    "/payments/:paymentId/approve",
    adminAuth,
    async (req, res) => {
        let session;

        try {
            const { paymentId } = req.params;

            if (!mongoose.Types.ObjectId.isValid(paymentId)) {
                return res.status(400).json({
                    message: "Invalid payment ID.",
                });
            }

            session = await mongoose.startSession();

            let approvedPayment;
            let updatedFeeRecord;

            await session.withTransaction(async () => {
                const payment = await FeePayment.findById(paymentId)
                    .session(session);

                if (!payment) {
                    const error = new Error("Payment not found.");
                    error.statusCode = 404;
                    throw error;
                }

                if (payment.status !== "Pending") {
                    const error = new Error(
                        "This payment has already been processed."
                    );
                    error.statusCode = 400;
                    throw error;
                }

                const feeRecord = await FeeRecord.findById(payment.feeRecord)
                    .session(session);

                if (
                    !feeRecord ||
                    String(feeRecord.student) !== String(payment.student)
                ) {
                    const error = new Error("Related fee record not found.");
                    error.statusCode = 404;
                    throw error;
                }

                const amount = Number(payment.amount);
                const reserved = Number(feeRecord.reservedAmount || 0);

                if (
                    amount <= 0 ||
                    amount > feeRecord.balanceAmount ||
                    amount > reserved
                ) {
                    const error = new Error(
                        "Payment amount or reserved balance is invalid."
                    );
                    error.statusCode = 400;
                    throw error;
                }

                feeRecord.paidAmount =
                    Number(feeRecord.paidAmount) + amount;

                feeRecord.balanceAmount =
                    Number(feeRecord.totalAmount) -
                    Number(feeRecord.paidAmount);

                feeRecord.reservedAmount = reserved - amount;

                feeRecord.status =
                    feeRecord.balanceAmount === 0 ? "Paid" : "Partial";

                payment.status = "Completed";
                payment.verifiedBy = req.user._id;
                payment.verifiedAt = new Date();
                payment.verificationNote = req.body.verificationNote?.trim() || "";

                await feeRecord.save({ session });
                await payment.save({ session });

                approvedPayment = payment;
                updatedFeeRecord = feeRecord;
            });

            return res.json({
                message: "Payment approved successfully.",
                payment: approvedPayment,
                feeRecord: updatedFeeRecord,
            });

        } catch (error) {
            console.error("Approve payment error:", error);

            return res.status(error.statusCode || 500).json({
                message: error.statusCode
                    ? error.message
                    : "Failed to approve payment.",
            });

        } finally {
            if (session) await session.endSession();
        }
    }
);

// =====================================
// ADMIN: REJECT PAYMENT
// =====================================

router.patch(
    "/payments/:paymentId/reject",
    adminAuth,
    async (req, res) => {
        let session;

        try {
            const { paymentId } = req.params;
            const { remarks } = req.body;

            if (!mongoose.Types.ObjectId.isValid(paymentId)) {
                return res.status(400).json({
                    message: "Invalid payment ID.",
                });
            }

            session = await mongoose.startSession();

            let rejectedPayment;

            await session.withTransaction(async () => {
                const payment = await FeePayment.findById(paymentId)
                    .session(session);

                if (!payment) {
                    const error = new Error("Payment not found.");
                    error.statusCode = 404;
                    throw error;
                }

                if (payment.status !== "Pending") {
                    const error = new Error(
                        "This payment has already been processed."
                    );
                    error.statusCode = 400;
                    throw error;
                }

                const feeRecord = await FeeRecord.findById(payment.feeRecord)
                    .session(session);

                if (
                    !feeRecord ||
                    String(feeRecord.student) !== String(payment.student)
                ) {
                    const error = new Error("Related fee record not found.");
                    error.statusCode = 404;
                    throw error;
                }

                const reserved = Number(feeRecord.reservedAmount || 0);
                const amount = Number(payment.amount);

                if (amount <= 0 || reserved < amount) {
                    const error = new Error("Reserved payment amount is invalid.");
                    error.statusCode = 400;
                    throw error;
                }

                feeRecord.reservedAmount = reserved - amount;
                payment.status = "Rejected";
                payment.remarks = remarks?.trim() || payment.remarks;
                payment.verifiedBy = req.user._id;
                payment.verifiedAt = new Date();
                payment.verificationNote = remarks?.trim() || "";
                await feeRecord.save({ session });
                await payment.save({ session });

                rejectedPayment = payment;
            });

            return res.json({
                message: "Payment rejected successfully.",
                payment: rejectedPayment,
            });

        } catch (error) {
            console.error("Reject payment error:", error);

            return res.status(error.statusCode || 500).json({
                message: error.statusCode
                    ? error.message
                    : "Failed to reject payment.",
            });

        } finally {
            if (session) await session.endSession();
        }
    }
);


// =====================================
// ADMIN: GET STUDENT PAYMENT HISTORY
// =====================================
router.get(
    "/payments/student/:studentId",
    adminAuth,
    async (req, res) => {
        try {
            const { studentId } = req.params;

            if (!mongoose.Types.ObjectId.isValid(studentId)) {
                return res.status(400).json({
                    message: "Invalid student ID.",
                });
            }

            const payments = await FeePayment.find({
                student: studentId,
            })
                .populate("student", "name email phone")
                .populate("feeRecord", "description totalAmount")
                .sort({ createdAt: -1 });

            return res.json(payments);
        } catch (error) {
            console.error("Admin payment history error:", error);

            return res.status(500).json({
                message: "Failed to fetch student payment history.",
            });
        }
    }
);

export default router;
