
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import Syllabus from "../models/Syllabus.js";
import adminAuth from "../middleware/adminAuth.js";
import auth from "../middleware/auth.js";
import Application from "../models/Application.js";

const router = express.Router();



const uploadDir = "uploads/syllabus";

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName =
            Date.now() + "-" + file.originalname.replace(/\s+/g, "-");
        cb(null, uniqueName);
    },
});

const upload = multer({
    storage,
    limits: {
        fileSize: 50 * 1024 * 1024,
    },
    fileFilter: (req, file, cb) => {
        const allowedExtensions = [".pdf", ".doc", ".docx"];
        const extension = path.extname(file.originalname).toLowerCase();

        if (allowedExtensions.includes(extension)) {
            cb(null, true);
        } else {
            cb(new Error("Only PDF, DOC and DOCX files are allowed"));
        }
    },
});

// Add syllabus
router.post("/", adminAuth, upload.single("file"), async (req, res) => {
    try {
        const {
            examYear,
            syllabusTitle,
            danceStyle,
            syllabusType,
            externalUrl,
        } = req.body;

        if (!examYear || !syllabusTitle || !danceStyle || !syllabusType) {
            return res.status(400).json({
                success: false,
                message: "All required fields must be provided",
            });
        }

        if (syllabusType === "Upload File" && !req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload a syllabus file",
            });
        }

        if (
            syllabusType === "External URL/Video Link" &&
            !externalUrl
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide an external URL",
            });
        }

        const syllabus = await Syllabus.create({
            examYear,
            syllabusTitle,
            danceStyle,
            syllabusType,
            externalUrl: syllabusType === "External URL/Video Link"
                ? externalUrl
                : "",
            fileName: req.file ? req.file.originalname : "",
            filePath: req.file ? req.file.path.replace(/\\/g, "/") : "",
        });

        return res.status(201).json({
            success: true,
            message: "Syllabus added successfully",
            syllabus,
        });
    } catch (error) {
        console.error("Add syllabus error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to add syllabus",
        });
    }
});


// Get syllabus records according to student exam level
router.get("/", auth, async (req, res) => {
    try {
        const examOrder = [
            "Prarambhik",
            "Praveshika Pratham",
            "Praveshika Purna",
            "Madhyama Pratham",
            "Madhyama Purna",
            "Visharad Pratham",
            "Visharad Purna",
        ];

        let filter = {};

        // ADMIN: Can view all syllabus records
        if (req.role === "admin") {
            const { danceStyle, examYear } = req.query;

            if (danceStyle) {
                filter.danceStyle = danceStyle;
            }

            if (examYear) {
                filter.examYear = examYear;
            }
        }

        // STUDENT: Only approved and active students
        else {
            if (
                req.user.status !== "Active" ||
                req.user.application_status !== "Approved"
            ) {
                return res.status(403).json({
                    success: false,
                    message: "Your account is not approved to access syllabus.",
                });
            }

            // Get student's approved application
            const application = await Application.findOne({
                user: req.user._id,
                applicationStatus: "Approved",
            }).sort({ createdAt: -1 });

            if (!application) {
                return res.status(403).json({
                    success: false,
                    message: "Approved application not found.",
                });
            }

            const selectedExamIndex = examOrder.indexOf(
                application.examYear
            );

            if (selectedExamIndex === -1) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid exam level in your application.",
                });
            }

            // Allow selected exam and all previous exams
            const allowedExams = examOrder.slice(
                0,
                selectedExamIndex + 1
            );

            filter = {
                danceStyle: application.danceStyle,
                examYear: { $in: allowedExams },
            };
        }

        const syllabuses = await Syllabus.find(filter)
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            syllabuses,
        });

    } catch (error) {
        console.error("Get syllabus error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch syllabus",
        });
    }
});

// Update syllabus
router.put("/:id", adminAuth, upload.single("file"), async (req, res) => {
    try {
        const syllabus = await Syllabus.findById(req.params.id);

        if (!syllabus) {
            return res.status(404).json({
                success: false,
                message: "Syllabus not found",
            });
        }

        const {
            examYear,
            syllabusTitle,
            danceStyle,
            syllabusType,
            externalUrl,
        } = req.body;

        if (!examYear || !syllabusTitle || !danceStyle || !syllabusType) {
            return res.status(400).json({
                success: false,
                message: "All required fields must be provided",
            });
        }

        if (
            syllabusType === "Upload File" &&
            !req.file &&
            !syllabus.filePath
        ) {
            return res.status(400).json({
                success: false,
                message: "Please upload a syllabus file",
            });
        }

        if (syllabusType === "External URL/Video Link" && !externalUrl) {
            return res.status(400).json({
                success: false,
                message: "Please provide an external URL",
            });
        }

        if (req.file || syllabusType === "External URL/Video Link") {
            if (syllabus.filePath && fs.existsSync(syllabus.filePath)) {
                fs.unlinkSync(syllabus.filePath);
            }
        }

        syllabus.examYear = examYear;
        syllabus.syllabusTitle = syllabusTitle;
        syllabus.danceStyle = danceStyle;
        syllabus.syllabusType = syllabusType;
        syllabus.externalUrl =
            syllabusType === "External URL/Video Link" ? externalUrl : "";

        if (req.file) {
            syllabus.fileName = req.file.originalname;
            syllabus.filePath = req.file.path.replace(/\\/g, "/");
        } else if (syllabusType === "External URL/Video Link") {
            syllabus.fileName = "";
            syllabus.filePath = "";
        }

        await syllabus.save();

        return res.status(200).json({
            success: true,
            message: "Syllabus updated successfully",
            syllabus,
        });
    } catch (error) {
        console.error("Update syllabus error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update syllabus",
        });
    }
});

// Delete syllabus
router.delete("/:id", adminAuth, async (req, res) => {
    try {
        const syllabus = await Syllabus.findById(req.params.id);

        if (!syllabus) {
            return res.status(404).json({
                success: false,
                message: "Syllabus not found",
            });
        }

        if (syllabus.filePath && fs.existsSync(syllabus.filePath)) {
            fs.unlinkSync(syllabus.filePath);
        }

        await Syllabus.findByIdAndDelete(req.params.id);

        return res.status(200).json({
            success: true,
            message: "Syllabus deleted successfully",
        });
    } catch (error) {
        console.error("Delete syllabus error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete syllabus",
        });
    }
});


export default router;
