
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import Resources from "../models/Resources.js";
import adminAuth from "../middleware/adminAuth.js";
import auth from "../middleware/auth.js";
import Application from "../models/Application.js";

const router = express.Router();

const uploadDir = "uploads/resources";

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

// Add Resource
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

        const resource = await Resources.create({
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
            message: "Resource added successfully.",
            resource,
        });
    } catch (error) {
        if (req.file) deleteUploadedFile(req.file.path);

        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
});

// Get Resources according to student exam level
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

        // ADMIN: Can view all resources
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
                    message: "Your account is not approved to access resources.",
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

        const resources = await Resources.find(filter)
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            resources,
        });

    } catch (error) {
        console.error("Get Resources Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch resources.",
        });
    }
});

// Update Resource
router.put("/:id", adminAuth, upload.single("file"), async (req, res) => {
    try {
        const resource = await Resources.findById(req.params.id);

        if (!resource) {
            if (req.file) deleteUploadedFile(req.file.path);

            return res.status(404).json({
                success: false,
                message: "Resource not found.",
            });
        }

        const { examYear, title, danceStyle, type, externalUrl } = req.body;

        if (examYear) resource.examYear = examYear;
        if (title) resource.title = title;
        if (danceStyle) resource.danceStyle = danceStyle;

        if (type) {
            resource.type = type;

            if (type === "Upload File") {
                resource.externalUrl = "";
            } else {
                resource.fileName = "";
                resource.filePath = "";
                resource.externalUrl = externalUrl || "";
            }
        } else if (externalUrl !== undefined) {
            resource.externalUrl = externalUrl;
        }

        if (req.file) {
            deleteUploadedFile(resource.filePath);
            resource.fileName = req.file.originalname;
            resource.filePath = req.file.path.replace(/\\/g, "/");
            resource.externalUrl = "";
            resource.type = "Upload File";
        }

        await resource.save();

        res.json({
            success: true,
            message: "Resource updated successfully.",
            resource,
        });
    } catch (error) {
        if (req.file) deleteUploadedFile(req.file.path);

        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
});

// Delete Resource
router.delete("/:id", adminAuth, async (req, res) => {
    try {
        const resource = await Resources.findById(req.params.id);

        if (!resource) {
            return res.status(404).json({
                success: false,
                message: "Resource not found.",
            });
        }

        deleteUploadedFile(resource.filePath);
        await resource.deleteOne();

        res.json({
            success: true,
            message: "Resource deleted successfully.",
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
});

export default router;
