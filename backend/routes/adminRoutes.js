
import express from "express";
import Application from "../models/Application.js";
import User from "../models/User.js";
import adminAuth from "../middleware/adminAuth.js";
import bcrypt from "bcryptjs";
import multer from "multer";
import sharp from "sharp";
import mongoose from "mongoose";
import Admin from "../models/Admin.js";
import Batch from "../models/Batch.js";
import auth from "../middleware/auth.js";
import BatchEnrollment from "../models/BatchEnrollment.js";
import StudentProfile from "../models/StudentProfile.js";

const router = express.Router();


router.use(adminAuth);
// ==================== ADD STUDENT BY ADMIN ====================

const storage = multer.memoryStorage();

const studentUpload = multer({
    storage,
    limits: {
        fileSize: 2 * 1024 * 1024,
        files: 3,
    },
    fileFilter: (req, file, cb) => {
        if (file.fieldname === "photo") {
            if (file.mimetype.startsWith("image/")) {
                return cb(null, true);
            }
            return cb(new Error("Student photo must be an image."));
        }

        if (
            ["birthCertificate", "marriageCertificate"].includes(file.fieldname)
        ) {
            if (
                file.mimetype === "application/pdf" &&
                file.originalname.toLowerCase().endsWith(".pdf")
            ) {
                return cb(null, true);
            }
            return cb(new Error("Certificates must be PDF files."));
        }

        return cb(new Error("Invalid document field."));
    },
});

const uploadStudentDocuments = (req, res, next) => {
    studentUpload.fields([
        { name: "photo", maxCount: 1 },
        { name: "birthCertificate", maxCount: 1 },
        { name: "marriageCertificate", maxCount: 1 },
    ])(req, res, (error) => {
        if (error) {
            return res.status(400).json({
                success: false,
                message: error.message || "Document upload failed.",
            });
        }

        next();
    });
};

router.post(
    "/students",
    auth,
    adminAuth,
    uploadStudentDocuments,
    async (req, res) => {
        let createdUser = null;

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
                description,
                termsAccepted,
            } = req.body;

            const normalizedEmail = String(email || "").trim().toLowerCase();

            // Required fields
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
            };

            for (const [field, value] of Object.entries(requiredFields)) {
                if (!String(value || "").trim()) {
                    return res.status(400).json({
                        success: false,
                        message: `${field} is required.`,
                    });
                }
            }

            // Name validation
            if (fullName.trim().length > 100) {
                return res.status(400).json({
                    success: false,
                    message: "Student name cannot exceed 100 characters.",
                });
            }

            // Email validation
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)) {
                return res.status(400).json({
                    success: false,
                    message: "Please enter a valid email address.",
                });
            }

            // Password validation
            if (password.length < 8) {
                return res.status(400).json({
                    success: false,
                    message: "Password must contain at least 8 characters.",
                });
            }

            // Phone validation
            if (!/^[6-9]\d{9}$/.test(phone)) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid 10-digit Indian mobile number.",
                });
            }

            // DOB validation
            const birthDate = new Date(dob);

            if (
                Number.isNaN(birthDate.getTime()) ||
                birthDate >= new Date()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please enter a valid date of birth.",
                });
            }

            // Allowed values

            // Allowed values

            const allowedMaritalStatus = ["Single", "Married"];

            const allowedDanceStyles = [
                "Kathak",
                "Bharatanatyam",
                "Odissi",
            ];
            // Verify selected batch from Batch Management
            const selectedBatch = await Batch.findOne({
                batchName: batchName.trim(),
                danceStyle: danceStyle,
                status: "Active",
            });

            if (!selectedBatch) {
                return res.status(400).json({
                    success: false,
                    message: "Selected batch is invalid or inactive for this dance style.",
                });
            }

            const allowedExams = [
                "Prarambhik",
                "Praveshika Pratham",
                "Praveshika Purna",
                "Madhyama Pratham",
                "Madhyama Purna",
                "Visharad Pratham",
                "Visharad Purna",
            ];

            const allowedBranches = [
                "Baner",
                "Pashan",
                "Wakad",
                "Other",
            ];


            if (!allowedMaritalStatus.includes(maritalStatus)) {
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

            if (!allowedBranches.includes(branch)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid branch.",
                });
            }

            if (String(termsAccepted) !== "true") {
                return res.status(400).json({
                    success: false,
                    message: "Please accept the Terms and Conditions.",
                });
            }

            // Required documents
            const photo = req.files?.photo?.[0];
            const birthCertificate = req.files?.birthCertificate?.[0];
            const marriageCertificate = req.files?.marriageCertificate?.[0];

            if (!photo || !birthCertificate) {
                return res.status(400).json({
                    success: false,
                    message: "Photo and birth certificate are required.",
                });
            }

            if (maritalStatus === "Married" && !marriageCertificate) {
                return res.status(400).json({
                    success: false,
                    message: "Marriage certificate is required.",
                });
            }

            // Photo validation
            const imageMetadata = await sharp(photo.buffer).metadata();

            if (
                imageMetadata.width !== 250 ||
                imageMetadata.height !== 250
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Student photo must be exactly 250 x 250 pixels.",
                });
            }

            // PDF validation
            const validatePdf = (file) => {
                return (
                    file &&
                    file.mimetype === "application/pdf" &&
                    file.originalname.toLowerCase().endsWith(".pdf") &&
                    file.size <= 500 * 1024 &&
                    file.buffer.subarray(0, 5).toString() === "%PDF-"
                );
            };

            if (!validatePdf(birthCertificate)) {
                return res.status(400).json({
                    success: false,
                    message: "Birth certificate must be a valid PDF up to 500 KB.",
                });
            }

            if (
                marriageCertificate &&
                !validatePdf(marriageCertificate)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Marriage certificate must be a valid PDF up to 500 KB.",
                });
            }

            // Check duplicate email in both collections
            const existingUser = await User.findOne({
                email: normalizedEmail,
            });

            const existingAdmin = await Admin.findOne({
                email: normalizedEmail,
            });

            if (existingUser || existingAdmin) {
                return res.status(409).json({
                    success: false,
                    message: "An account with this email already exists.",
                });
            }

            // Create User account
            const hashedPassword = await bcrypt.hash(password, 12);

            createdUser = await User.create({
                name: fullName.trim(),
                email: normalizedEmail,
                password: hashedPassword,
                is_admin: 0,
                status: "Pending",
                application_status: "Pending",
            });

            // Create Application linked to the new User
            const applicationData = {
                user: createdUser._id,
                fullName: fullName.trim(),
                dob,
                email: normalizedEmail,
                maritalStatus,
                phone,
                fatherName: fatherName.trim(),
                motherName: motherName.trim(),
                permanentAddress: permanentAddress.trim(),
                currentAddress: currentAddress.trim(),
                program: danceStyle,
                batchName,
                danceStyle,
                examYear,
                branch,
                description: description || "",
                termsAccepted: true,

                photo: {
                    data: photo.buffer,
                    contentType: photo.mimetype,
                    originalName: photo.originalname,
                },

                birthCertificate: {
                    data: birthCertificate.buffer,
                    contentType: birthCertificate.mimetype,
                    originalName: birthCertificate.originalname,
                },

                applicationStatus: "Pending",
            };

            if (marriageCertificate) {
                applicationData.marriageCertificate = {
                    data: marriageCertificate.buffer,
                    contentType: marriageCertificate.mimetype,
                    originalName: marriageCertificate.originalname,
                };
            }

            const application = await Application.create(applicationData);

            return res.status(201).json({
                success: true,
                message: "Student added successfully. Application is pending approval.",
                student: {
                    _id: createdUser._id,
                    id: createdUser.id,
                    name: createdUser.name,
                    email: createdUser.email,
                    status: createdUser.status,
                    application_status: createdUser.application_status,
                },
                applicationId: application._id,
            });

        } catch (error) {
            console.error("Admin add student error:", error);

            // If application creation fails, remove the newly created User
            if (createdUser) {
                await User.findByIdAndDelete(createdUser._id);
            }

            if (error.code === 11000) {
                return res.status(409).json({
                    success: false,
                    message: "This student or exam application already exists.",
                });
            }

            return res.status(500).json({
                success: false,
                message: error.message || "Failed to add student.",
            });
        }
    }
);
// Admin Dashboard Statistics
router.get("/stats", async (req, res) => {
    try {
        const [
            totalStudents,
            pendingApplications,
            activeStudents,
            rejectedApplications,
        ] = await Promise.all([
            User.countDocuments({ is_admin: 0 }),
            Application.countDocuments({ applicationStatus: "Pending" }),
            User.countDocuments({
                is_admin: { $ne: 1 },
                status: "Active",
            }),
            Application.countDocuments({ applicationStatus: "Rejected" }),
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
            message: "Failed to fetch dashboard statistics",
        });
    }
});

router.get("/applications", async (req, res) => {
    try {
        const applications = await Application.find()
            .select(
                "-photo.data -birthCertificate.data -marriageCertificate.data"
            )
            .populate("user", "name email status application_status")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            applications,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch applications",
            error: error.message,
        });
    }
});


router.get("/applications/:id", async (req, res) => {
    try {
        const application = await Application.findById(req.params.id)
            .select(
                "-photo.data -birthCertificate.data -marriageCertificate.data"
            )
            .populate("user", "name email status application_status");

        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Application not found",
            });
        }

        res.status(200).json({
            success: true,
            application,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch application",
            error: error.message,
        });
    }
});


router.get(
    "/applications/:id/documents/:documentType",
    async (req, res) => {
        try {
            const { id, documentType } = req.params;

            const allowedTypes = [
                "photo",
                "birthCertificate",
                "marriageCertificate",
            ];

            if (!allowedTypes.includes(documentType)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid document type",
                });
            }

            const application = await Application.findById(id);

            if (!application) {
                return res.status(404).json({
                    success: false,
                    message: "Application not found",
                });
            }

            const document = application[documentType];

            if (!document || !document.data) {
                return res.status(404).json({
                    success: false,
                    message: "Document not found",
                });
            }

            res.set("Content-Type", document.contentType);
            res.set("Content-Disposition", "inline");

            return res.send(document.data);
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Failed to fetch document",
                error: error.message,
            });
        }
    }
);


// ==================== EDIT APPLICATION (ALL STATUSES) ====================

router.put(
    "/applications/:id",
    uploadStudentDocuments,
    async (req, res) => {
        try {
            const application = await Application.findById(req.params.id);

            if (!application) {
                return res.status(404).json({
                    success: false,
                    message: "Application not found.",
                });
            }

            const student = await User.findById(application.user);

            if (!student || Number(student.is_admin) === 1) {
                return res.status(404).json({
                    success: false,
                    message: "Linked student account not found.",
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
                "description",
            ];

            // Update only provided fields; ignore undefined fields
            for (const field of fields) {
                if (req.body[field] !== undefined) {
                    application[field] = String(req.body[field]).trim();
                }
            }

            application.email = String(application.email)
                .trim()
                .toLowerCase();

            application.fullName = String(application.fullName).trim();
            application.fatherName = String(application.fatherName).trim();
            application.motherName = String(application.motherName).trim();
            application.permanentAddress =
                String(application.permanentAddress).trim();
            application.currentAddress =
                String(application.currentAddress).trim();

            if (application.fullName.length > 100) {
                return res.status(400).json({
                    success: false,
                    message: "Student name cannot exceed 100 characters.",
                });
            }

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(application.email)) {
                return res.status(400).json({
                    success: false,
                    message: "Please enter a valid email address.",
                });
            }

            if (!/^[6-9]\d{9}$/.test(application.phone)) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid 10-digit mobile number.",
                });
            }

            const birthDate = new Date(application.dob);

            if (
                Number.isNaN(birthDate.getTime()) ||
                birthDate >= new Date()
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please enter a valid date of birth.",
                });
            }

            if (!["Single", "Married"].includes(application.maritalStatus)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid marital status.",
                });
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

            const allowedBranches = [
                "Baner",
                "Pashan",
                "Wakad",
                "Other",
            ];

            if (
                !allowedDanceStyles.includes(application.danceStyle) ||
                application.program !== application.danceStyle ||
                !allowedExams.includes(application.examYear) ||
                !allowedBranches.includes(application.branch)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please select valid application details.",
                });
            }

            if (String(req.body.termsAccepted) !== "true") {
                return res.status(400).json({
                    success: false,
                    message: "Please accept the Terms and Conditions.",
                });
            }

            //check duplicate email 
            const existingUser = await User.findOne({
                email: application.email,
                _id: { $ne: student._id },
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

                    
            const photo = req.files?.photo?.[0];
            const birthCertificate = req.files?.birthCertificate?.[0];
            const marriageCertificate =
                req.files?.marriageCertificate?.[0];

            if (photo) {
                const metadata = await sharp(photo.buffer).metadata();

                if (metadata.width !== 250 || metadata.height !== 250) {
                    return res.status(400).json({
                        success: false,
                        message: "Student photo must be exactly 250 x 250 pixels.",
                    });
                }

                application.photo = {
                    data: photo.buffer,
                    contentType: photo.mimetype,
                    originalName: photo.originalname,
                };
            }

            const validatePdf = (file) =>
                file &&
                file.mimetype === "application/pdf" &&
                file.originalname.toLowerCase().endsWith(".pdf") &&
                file.size <= 500 * 1024 &&
                file.buffer.subarray(0, 5).toString() === "%PDF-";

            if (birthCertificate) {
                if (!validatePdf(birthCertificate)) {
                    return res.status(400).json({
                        success: false,
                        message: "Birth certificate must be a valid PDF up to 500 KB.",
                    });
                }

                application.birthCertificate = {
                    data: birthCertificate.buffer,
                    contentType: birthCertificate.mimetype,
                    originalName: birthCertificate.originalname,
                };
            }

            if (application.maritalStatus === "Married") {
                if (marriageCertificate) {
                    if (!validatePdf(marriageCertificate)) {
                        return res.status(400).json({
                            success: false,
                            message: "Marriage certificate must be a valid PDF up to 500 KB.",
                        });
                    }

                    application.marriageCertificate = {
                        data: marriageCertificate.buffer,
                        contentType: marriageCertificate.mimetype,
                        originalName: marriageCertificate.originalname,
                    };
                }

                if (!application.marriageCertificate?.data) {
                    return res.status(400).json({
                        success: false,
                        message: "Marriage certificate is required.",
                    });
                }
            } else {
                application.marriageCertificate = undefined;
            }

            if (
                !application.photo?.data ||
                !application.birthCertificate?.data
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Photo and birth certificate are required.",
                });
            }

            // Batch बदलला आहे का?
            const batchChanged =
                req.body.batchName !== undefined ||
                req.body.danceStyle !== undefined ||
                req.body.branch !== undefined;

            let selectedBatch = null;

            if (batchChanged) {
                selectedBatch = await Batch.findOne({
                    batchName: application.batchName,
                    danceStyle: application.danceStyle,
                    branch: application.branch,
                    status: "Active",
                });

                if (!selectedBatch) {
                    return res.status(400).json({
                        success: false,
                        message: "Selected batch is invalid or inactive.",
                    });
                }
            }

            // Update application status and batch enrollment if approved
            if (
                application.applicationStatus === "Approved" &&
                batchChanged
            ) {
                const existingEnrollment = await BatchEnrollment.findOne({
                    batch: selectedBatch._id,
                    student: student._id,
                });

                const alreadyEnrolled =
                    existingEnrollment?.status === "Active";

                const activeCount = await BatchEnrollment.countDocuments({
                    batch: selectedBatch._id,
                    status: "Active",
                    student: { $ne: student._id },
                });

                if (
                    !alreadyEnrolled &&
                    activeCount >= selectedBatch.maxStudents
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Selected batch is full. Please select another batch.",
                    });
                }

                await BatchEnrollment.updateMany(
                    {
                        student: student._id,
                        status: "Active",
                        batch: { $ne: selectedBatch._id },
                    },
                    {
                        $set: { status: "Inactive" },
                    }
                );

                const feeAmount =
                    selectedBatch.feeType === "Monthly"
                        ? selectedBatch.monthlyFee
                        : selectedBatch.quarterlyFee;

                if (existingEnrollment) {
                    existingEnrollment.feeType = selectedBatch.feeType;
                    existingEnrollment.feeAmount = feeAmount;
                    existingEnrollment.status = "Active";
                    await existingEnrollment.save();
                } else {
                    await BatchEnrollment.create({
                        batch: selectedBatch._id,
                        student: student._id,
                        feeType: selectedBatch.feeType,
                        feeAmount,
                        status: "Active",
                    });
                }
            }

            // Student login profile update
            student.name = application.fullName;
            student.email = application.email;

            if (application.applicationStatus === "Pending") {
                student.application_status = "Pending";
            } else if (application.applicationStatus === "Approved") {
                student.application_status = "Approved";
            } else {
                student.application_status = "Rejected";
            }

            // Save changes
            await application.save();
            await student.save();

            return res.status(200).json({
                success: true,
                message: "Application updated successfully.",
                application,
            });
        } catch (error) {
            console.error("Edit application error:", error);

            if (error.code === 11000) {
                return res.status(409).json({
                    success: false,
                    message: "This application or exam year already exists.",
                });
            }

            return res.status(500).json({
                success: false,
                message: error.message || "Failed to update application.",
            });
        }
    }
);

router.patch("/applications/:id/review", async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const { status, remarks } = req.body;

        if (!["Approved", "Rejected"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be Approved or Rejected",
            });
        }

        const cleanRemarks = String(remarks || "").trim();

        if (status === "Rejected" && !cleanRemarks) {
            return res.status(400).json({
                success: false,
                message: "Please enter a rejection reason.",
            });
        }

        if (cleanRemarks.length > 2000) {
            return res.status(400).json({
                success: false,
                message: "Remarks cannot exceed 2000 characters",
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
                    message: "Application not found",
                };
                return;
            }

            if (application.applicationStatus !== "Pending") {
                result = {
                    status: 400,
                    message: "This application has already been reviewed",
                };
                return;
            }

            const student = await User.findById(
                application.user
            ).session(session);

            if (!student || Number(student.is_admin) === 1) {
                result = {
                    status: 404,
                    message: "Student account not found",
                };
                return;
            }

            // APPROVAL PROCESS
            if (status === "Approved") {

                // 1. Find selected active batch
                const selectedBatch = await Batch.findOne({
                    batchName: application.batchName,
                    danceStyle: application.danceStyle,
                    branch: application.branch,
                    status: "Active",
                }).session(session);

                if (!selectedBatch) {
                    result = {
                        status: 400,
                        message:
                            "Selected batch is unavailable. Please assign an active batch before approval.",
                    };
                    return;
                }

                // 2. Check existing enrollment
                let enrollment = await BatchEnrollment.findOne({
                    batch: selectedBatch._id,
                    student: student._id,
                }).session(session);

                const alreadyEnrolled =
                    enrollment && enrollment.status === "Active";

                // 3. Check batch capacity
                const activeCount = await BatchEnrollment.countDocuments({
                    batch: selectedBatch._id,
                    status: "Active",
                }).session(session);

                if (
                    !alreadyEnrolled &&
                    activeCount >= selectedBatch.maxStudents
                ) {
                    result = {
                        status: 400,
                        message:
                            "Selected batch is full. Please select another batch.",
                    };
                    return;
                }

                // 4. Create StudentProfile if it does not exist
                let studentProfile = await StudentProfile.findOne({
                    user: student._id,
                }).session(session);

                if (!studentProfile) {
                    studentProfile = new StudentProfile({
                        user: student._id,
                        dob: application.dob,
                        maritalStatus: application.maritalStatus,
                        phone: application.phone,
                        fatherName: application.fatherName,
                        motherName: application.motherName,
                        permanentAddress: application.permanentAddress,
                        currentAddress: application.currentAddress,
                    });

                    await studentProfile.save({ session });
                }

                // 5. Deactivate previous active batch enrollments
                await BatchEnrollment.updateMany(
                    {
                        student: student._id,
                        status: "Active",
                        batch: { $ne: selectedBatch._id },
                    },
                    {
                        $set: { status: "Inactive" },
                    },
                    { session }
                );

                // 6. Calculate fee
                const feeAmount =
                    selectedBatch.feeType === "Monthly"
                        ? selectedBatch.monthlyFee
                        : selectedBatch.quarterlyFee;

                // 7. Create or update BatchEnrollment
                if (enrollment) {
                    enrollment.feeType = selectedBatch.feeType;
                    enrollment.feeAmount = feeAmount;
                    enrollment.status = "Active";

                    await enrollment.save({ session });
                } else {
                    await BatchEnrollment.create(
                        [{
                            batch: selectedBatch._id,
                            student: student._id,
                            feeType: selectedBatch.feeType,
                            feeAmount,
                            status: "Active",
                        }],
                        { session }
                    );
                }

                // 8. Activate student account
                student.status = "Active";
                student.application_status = "Approved";

            } else {
                // REJECTION PROCESS
                student.application_status = "Rejected";
            }

            // 9. Update application review details
            application.applicationStatus = status;
            application.reviewedBy = req.user._id;
            application.reviewedAt = new Date();
            application.reviewRemarks = cleanRemarks;

            await application.save({ session });
            await student.save({ session });

            result = {
                status: 200,
                message:
                    status === "Approved"
                        ? "Application approved and student profile created successfully."
                        : "Application rejected successfully.",
                application,
            };
        });

        if (result?.status !== 200) {
            return res.status(result?.status || 500).json({
                success: false,
                message: result?.message || "Application review failed",
            });
        }

        return res.status(200).json({
            success: true,
            message: result.message,
            application: result.application,
        });

    } catch (error) {
        console.error("Application review error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to review application",
            error: error.message,
        });

    } finally {
        await session.endSession();
    }
});

// ==================== DELETE APPLICATION ====================

router.delete("/applications/:id", async (req, res) => {
    try {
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
            message: "Application deleted successfully. Student account and batch enrollment are preserved.",
        });

    } catch (error) {
        console.error("Delete application error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete application.",
        });
    }
});

// ==================== GET ALL STUDENTS ====================

router.get("/students", async (req, res) => {
    try {
        const {
            search = "",
            status = "All",
            danceStyle = "All",
            applicationStatus = "All",
        } = req.query;

        // Only approved applications are eligible for All Students
        const approvedApplications = await Application.find({
            applicationStatus: "Approved",
        })
            .select("user danceStyle program applicationStatus")
            .sort({ createdAt: -1 })
            .lean();

        const approvedStudentIds = [
            ...new Set(
                approvedApplications
                    .filter((app) => app.user)
                    .map((app) => String(app.user))
            ),
        ];

        const filter = {
            _id: { $in: approvedStudentIds },
            is_admin: 0,
            application_status: "Approved",
        };

        if (status !== "All") {
            filter.status = status;
        }

        if (search.trim()) {
            filter.$or = [
                { name: { $regex: search.trim(), $options: "i" } },
                { email: { $regex: search.trim(), $options: "i" } },
            ];
        }

        const students = await User.find(filter)
            .select("-password -remember_token")
            .sort({ created_at: -1 })
            .lean();

        const applicationMap = new Map();

        for (const app of approvedApplications) {
            if (!app.user) continue;

            const id = String(app.user);

            if (!applicationMap.has(id)) {
                applicationMap.set(id, app);
            }
        }

        let result = students.map((student) => {
            const app = applicationMap.get(String(student._id));

            return {
                ...student,
                danceStyle: app?.danceStyle || app?.program || "Not selected",
                applicationStatus: "Approved",
            };
        });

        if (danceStyle !== "All") {
            result = result.filter(
                (student) => student.danceStyle === danceStyle
            );
        }



        return res.status(200).json({
            success: true,
            count: result.length,
            students: result,
        });
    } catch (error) {
        console.error("Get students error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch students.",
        });
    }
});

// ==================== GET STUDENT DETAILS ====================

router.get("/students/:id", auth, adminAuth, async (req, res) => {
    try {
        const student = await User.findOne({
            _id: req.params.id,
            is_admin: 0,
            application_status: "Approved",
        })
            .select("-password -remember_token")
            .lean();

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Approved student not found",
            });
        }

        // Fetch latest approved application only
        const application = await Application.findOne({
            user: student._id,
            applicationStatus: "Approved",
        })
            .select("-photo -birthCertificate -marriageCertificate")
            .sort({ createdAt: -1 })
            .lean();

        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Approved application not found",
            });
        }

        return res.status(200).json({
            success: true,
            student,
            application,
        });

    } catch (error) {
        console.error("Get student details error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch student details",
        });
    }
});
// ==================== CHANGE STUDENT BATCH ====================
router.patch("/students/:id/batch", async (req, res) => {
    try {
        const { batchId } = req.body;

        if (!batchId) {
            return res.status(400).json({
                success: false,
                message: "Please select a batch",
            });
        }

        const student = await User.findById(req.params.id);

        if (!student || Number(student.is_admin) === 1) {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        if (
            student.status !== "Active" ||
            student.application_status !== "Approved"
        ) {
            return res.status(400).json({
                success: false,
                message: "Only active and approved students can change batches",
            });
        }

        const application = await Application.findOne({
            user: student._id,
            applicationStatus: "Approved",
        }).sort({ createdAt: -1 });

        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Approved application not found",
            });
        }

        const selectedBatch = await Batch.findOne({
            _id: batchId,
            status: "Active",
        });

        if (!selectedBatch) {
            return res.status(404).json({
                success: false,
                message: "Selected batch is not available",
            });
        }

        const existingEnrollment = await BatchEnrollment.findOne({
            batch: selectedBatch._id,
            student: student._id,
        });

        const alreadyEnrolled =
            existingEnrollment?.status === "Active";

        const activeCount = await BatchEnrollment.countDocuments({
            batch: selectedBatch._id,
            status: "Active",
            student: { $ne: student._id },
        });

        if (
            !alreadyEnrolled &&
            activeCount >= selectedBatch.maxStudents
        ) {
            return res.status(400).json({
                success: false,
                message: "Selected batch is full",
            });
        }

        // Deactivate any previous active batch enrollments
        await BatchEnrollment.updateMany(
            {
                student: student._id,
                status: "Active",
                batch: { $ne: selectedBatch._id },
            },
            {
                $set: { status: "Inactive" },
            }
        );

        const feeAmount =
            selectedBatch.feeType === "Monthly"
                ? selectedBatch.monthlyFee
                : selectedBatch.quarterlyFee;

        //Create enrollments in the new batch or reactivate existing ones
        if (existingEnrollment) {
            existingEnrollment.feeType = selectedBatch.feeType;
            existingEnrollment.feeAmount = feeAmount;
            existingEnrollment.status = "Active";

            await existingEnrollment.save();
        } else {
            await BatchEnrollment.create({
                batch: selectedBatch._id,
                student: student._id,
                feeType: selectedBatch.feeType,
                feeAmount,
                status: "Active",
            });
        }

        //Update Application with new batch information
        application.batchName = selectedBatch.batchName;
        application.danceStyle = selectedBatch.danceStyle;
        application.branch = selectedBatch.branch;

        await application.save();

        return res.status(200).json({
            success: true,
            message: "Student batch changed successfully",
            batch: selectedBatch,
        });

    } catch (error) {
        console.error("Change student batch error:", error);

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to change student batch",
        });
    }
});

router.put("/students/:id", auth, adminAuth, async (req, res) => {
    try {
        const student = await User.findOne({
            _id: req.params.id,
            is_admin: 0,
            application_status: "Approved",
        });

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Approved student not found",
            });
        }

        const application = await Application.findOne({
            user: student._id,
            applicationStatus: "Approved",
        }).sort({ createdAt: -1 });

        if (!application) {
            return res.status(404).json({
                success: false,
                message: "Approved application not found",
            });
        }

        // Update allowed fields
        const allowedFields = [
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
            "description",
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                application[field] = req.body[field];
            }
        }

        // Update student name
        if (req.body.fullName !== undefined) {
            student.name = String(req.body.fullName).trim();
            application.fullName = student.name;
        }

        // Update email
        if (req.body.email !== undefined) {
            const normalizedEmail = String(req.body.email)
                .trim()
                .toLowerCase();

            const existingUser = await User.findOne({
                email: normalizedEmail,
                _id: { $ne: student._id },
            });

            const existingAdmin = await Admin.findOne({
                email: normalizedEmail,
            });

            if (existingUser || existingAdmin) {
                return res.status(409).json({
                    success: false,
                    message: "This email is already registered.",
                });
            }

            student.email = normalizedEmail;
            application.email = normalizedEmail;
        }

        // Find selected active batch
        const selectedBatch = await Batch.findOne({
            batchName: application.batchName,
            danceStyle: application.danceStyle,
            branch: application.branch,
            status: "Active",
        });

        if (!selectedBatch) {
            return res.status(400).json({
                success: false,
                message: "Selected batch is invalid or inactive.",
            });
        }

        // Check current active enrollment in selected batch
        const existingTargetEnrollment = await BatchEnrollment.findOne({
            batch: selectedBatch._id,
            student: student._id,
        });

        // Check available capacity, excluding this student
        const currentStudentCount = await BatchEnrollment.countDocuments({
            batch: selectedBatch._id,
            status: "Active",
            student: { $ne: student._id },
        });

        if (
            currentStudentCount >= selectedBatch.maxStudents &&
            existingTargetEnrollment?.status !== "Active"
        ) {
            return res.status(400).json({
                success: false,
                message: "Selected batch is full. Please select another batch.",
            });
        }

        // Calculate fee according to selected batch
        const feeAmount =
            selectedBatch.feeType === "Monthly"
                ? selectedBatch.monthlyFee
                : selectedBatch.quarterlyFee;

        // Save application and student details
        await application.save();
        await student.save();

        // Deactivate previous active batch enrollments
        await BatchEnrollment.updateMany(
            {
                student: student._id,
                status: "Active",
                batch: { $ne: selectedBatch._id },
            },
            {
                $set: { status: "Inactive" },
            }
        );

        // Create or reactivate enrollment in selected batch
        await BatchEnrollment.findOneAndUpdate(
            {
                batch: selectedBatch._id,
                student: student._id,
            },
            {
                $set: {
                    feeType: selectedBatch.feeType,
                    feeAmount,
                    status: "Active",
                },
                $setOnInsert: {
                    batch: selectedBatch._id,
                    student: student._id,
                    joinedAt: new Date(),
                },
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
            }
        );

        return res.status(200).json({
            success: true,
            message: "Student and batch updated successfully",
            student,
            application,
        });

    } catch (error) {
        console.error("Update student error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Duplicate enrollment or email.",
            });
        }

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update student",
        });
    }
});



router.patch("/students/:id/deactivate", async (req, res) => {
    try {
        const student = await User.findById(req.params.id);

        if (!student || Number(student.is_admin) === 1) {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        // Only approved students can be deactivated
        if (student.application_status !== "Approved") {
            return res.status(400).json({
                success: false,
                message: "Only approved students can be deactivated.",
            });
        }

        if (student.status === "Inactive") {
            return res.status(400).json({
                success: false,
                message: "Student is already inactive.",
            });
        }

        student.status = "Inactive";
        await student.save();

        return res.status(200).json({
            success: true,
            message: "Student deactivated successfully",
        });

    } catch (error) {
        console.error("Deactivate student error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to deactivate student",
        });
    }
});


// ==================== REACTIVATE STUDENT ====================

router.patch("/students/:id/reactivate", async (req, res) => {
    try {
        const student = await User.findById(req.params.id);

        if (!student || Number(student.is_admin) === 1) {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        // Only approved students can be reactivated
        if (student.application_status !== "Approved") {
            return res.status(400).json({
                success: false,
                message: "Only approved students can be reactivated.",
            });
        }

        if (student.status === "Active") {
            return res.status(400).json({
                success: false,
                message: "Student is already active.",
            });
        }

        student.status = "Active";
        await student.save();

        return res.status(200).json({
            success: true,
            message: "Student reactivated successfully",
            student: {
                _id: student._id,
                name: student.name,
                email: student.email,
                status: student.status,
                application_status: student.application_status,
            },
        });

    } catch (error) {
        console.error("Reactivate student error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to reactivate student",
        });
    }
});

export default router;
