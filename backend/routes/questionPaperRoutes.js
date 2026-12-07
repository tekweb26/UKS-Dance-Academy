
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import QuestionPaper from "../models/QuestionPaper.js";
import adminAuth from "../middleware/adminAuth.js";
import auth from "../middleware/auth.js";
import Application from "../models/Application.js";

const router = express.Router();

const uploadDir = "uploads/question-papers";

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueName =
            Date.now() + "-" + Math.round(Math.random() * 1e9);
        cb(null, uniqueName + path.extname(file.originalname).toLowerCase());
    },
});

const upload = multer({
    storage,
    limits: {
        fileSize: 50 * 1024 * 1024,
    },
    fileFilter: (req, file, cb) => {
        const allowed = [".pdf", ".doc", ".docx"];

        if (allowed.includes(path.extname(file.originalname).toLowerCase())) {
            cb(null, true);
        } else {
            cb(new Error("Only PDF, DOC and DOCX files are allowed."));
        }
    },
});



function deleteUploadedFile(filePath) {
    if (!filePath) return;

    const absolutePath = path.resolve(filePath);

    if (fs.existsSync(absolutePath)) {
        fs.unlinkSync(absolutePath);
    }
}

// Add Question Paper
router.post("/", adminAuth, upload.single("file"), async (req, res) => {
    try {
        const { examYear, title, danceStyle, type, externalUrl } = req.body;

        if (!examYear || !title || !danceStyle || !type) {
            return res.status(400).json({
                success: false,
                message: "All required fields must be provided.",
            });
        }

        if (type === "Upload File" && !req.file) {
            return res.status(400).json({
                success: false,
                message: "Please upload a file.",
            });
        }

        if (type !== "Upload File" && !externalUrl) {
            return res.status(400).json({
                success: false,
                message: "Please provide an external URL.",
            });
        }

        const questionPaper = await QuestionPaper.create({
            examYear,
            title,
            danceStyle,
            type,
            externalUrl: type === "Upload File" ? "" : externalUrl,
            fileName: req.file?.originalname || "",
            filePath: req.file ? req.file.path.replace(/\\/g, "/") : "",
        });

        res.status(201).json({
            success: true,
            message: "Question Paper added successfully.",
            questionPaper,
        });
    } catch (error) {
        if (req.file) deleteUploadedFile(req.file.path);

        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
});

// Get Question Papers according to student exam level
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

        // ADMIN: Can view all question papers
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
                    message: "Your account is not approved to access question papers.",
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

            // Selected exam and all previous exams
            const allowedExams = examOrder.slice(
                0,
                selectedExamIndex + 1
            );

            filter = {
                danceStyle: application.danceStyle,
                examYear: { $in: allowedExams },
            };
        }

        const questionPapers = await QuestionPaper.find(filter)
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            questionPapers,
        });

    } catch (error) {
        console.error("Get Question Papers Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch question papers.",
        });
    }
});

// Update Question Paper
router.put("/:id", adminAuth, upload.single("file"), async (req, res) => {
    try {
        const questionPaper = await QuestionPaper.findById(req.params.id);

        if (!questionPaper) {
            if (req.file) deleteUploadedFile(req.file.path);

            return res.status(404).json({
                success: false,
                message: "Question Paper not found.",
            });
        }

        const { examYear, title, danceStyle, type, externalUrl } = req.body;

        if (examYear) questionPaper.examYear = examYear;
        if (title) questionPaper.title = title;
        if (danceStyle) questionPaper.danceStyle = danceStyle;

        if (type) {
            questionPaper.type = type;

            if (type === "Upload File") {
                questionPaper.externalUrl = "";
            } else {
                questionPaper.fileName = "";
                questionPaper.filePath = "";
                questionPaper.externalUrl = externalUrl || "";
            }
        } else if (externalUrl !== undefined) {
            questionPaper.externalUrl = externalUrl;
        }

        if (req.file) {
            deleteUploadedFile(questionPaper.filePath);
            questionPaper.fileName = req.file.originalname;
            questionPaper.filePath = req.file.path.replace(/\\/g, "/");
            questionPaper.externalUrl = "";
            questionPaper.type = "Upload File";
        }

        await questionPaper.save();

        res.json({
            success: true,
            message: "Question Paper updated successfully.",
            questionPaper,
        });
    } catch (error) {
        if (req.file) deleteUploadedFile(req.file.path);

        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
});

// Delete Question Paper
router.delete("/:id", adminAuth, async (req, res) => {
    try {
        const questionPaper = await QuestionPaper.findById(req.params.id);

        if (!questionPaper) {
            return res.status(404).json({
                success: false,
                message: "Question Paper not found.",
            });
        }

        deleteUploadedFile(questionPaper.filePath);
        await questionPaper.deleteOne();

        res.json({
            success: true,
            message: "Question Paper deleted successfully.",
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
});

export default router;
