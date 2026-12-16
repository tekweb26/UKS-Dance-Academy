
import express from "express";
import multer from "multer";
import sharp from "sharp";
import Application from "../models/Application.js";
import User from "../models/User.js";
import auth from "../middleware/auth.js";
import Batch from "../models/Batch.js";
import mongoose from "mongoose";
import StudentExamHistory from "../models/StudentExamHistory.js";

const router = express.Router();

const MAX_PDF_SIZE = 500 * 1024;
const MAX_PHOTO_SIZE = 2 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PHOTO_SIZE,
    files: 3,
  },
  fileFilter: (req, file, cb) => {
    if (file.fieldname === "photo") {
      if (!file.mimetype?.startsWith("image/")) {
        return cb(new Error("Please select a valid image."));
      }
      return cb(null, true);
    }

    if (
      file.fieldname === "birthCertificate" ||
      file.fieldname === "marriageCertificate"
    ) {
      if (
        file.mimetype !== "application/pdf" ||
        !file.originalname.toLowerCase().endsWith(".pdf")
      ) {
        return cb(new Error("Please select a PDF document only."));
      }
      return cb(null, true);
    }

    return cb(new Error(`Unexpected file field: ${file.fieldname}`));
  },
});

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function requiredText(body, field, maxLength) {
  const value = cleanText(body[field]);

  if (!value) return `${field} is required.`;

  if (value.length > maxLength) {
    return `${field} must not exceed ${maxLength} characters.`;
  }

  return null;
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);
  const today = new Date(
    `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`
  );

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    date <= today
  );
}

function isPdf(file) {
  return Boolean(
    file &&
    file.mimetype === "application/pdf" &&
    file.originalname.toLowerCase().endsWith(".pdf") &&
    file.size <= MAX_PDF_SIZE &&
    file.buffer &&
    file.buffer.subarray(0, 5).toString() === "%PDF-"
  );
}

function asyncHandler(handler) {
  return (req, res, next) =>
    Promise.resolve(handler(req, res, next)).catch(next);
}
// ==================== GET MY APPLICATION ====================

router.get(
  "/my",
  auth,
  asyncHandler(async (req, res) => {
    const userId = req.user?._id || req.user?.id || req.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const application = await Application.findOne({
      user: userId,
    })
      .select(
        "-photo.data -birthCertificate.data -marriageCertificate.data"
      )
      .sort({ createdAt: -1 });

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
  })
);
router.post(
  "/",
  auth,
  (req, res, next) => {
    upload.fields([
      { name: "photo", maxCount: 1 },
      { name: "birthCertificate", maxCount: 1 },
      { name: "marriageCertificate", maxCount: 1 },
    ])(req, res, (err) => {
      if (err) {
        const message =
          err.code === "LIMIT_FILE_SIZE"
            ? "Uploaded file is too large. Photo limit is 2 MB and PDF limit is 500 KB."
            : err.message || "File upload failed.";

        return res.status(400).json({ message });
      }

      next();
    });
  },
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const files = req.files || {};

    const requiredFields = [
      ["fullName", 100],
      ["dob", 10],
      ["email", 254],
      ["maritalStatus", 20],
      ["phone", 10],
      ["fatherName", 100],
      ["motherName", 100],
      ["permanentAddress", 1000],
      ["currentAddress", 1000],
      ["danceStyle", 30],
      ["batchName", 100],
      ["examYear", 50],
      ["branch", 20],
    ];

    for (const [field, maxLength] of requiredFields) {
      const error = requiredText(body, field, maxLength);
      if (error) {
        return res.status(400).json({ message: error });
      }
    }

    const description = cleanText(body.description);

    if (description.length > 2000) {
      return res.status(400).json({
        message: "Description must not exceed 2000 characters.",
      });
    }

    const allowedDanceStyles = ["Kathak", "Bharatanatyam", "Odissi"];


    const allowedExamNames = [
      "Prarambhik",
      "Praveshika Pratham",
      "Praveshika Purna",
      "Madhyama Pratham",
      "Madhyama Purna",
      "Visharad Pratham",
      "Visharad Purna",
    ];

    const allowedBranches = ["Baner", "Pashan", "Wakad", "Other"];

    if (!allowedDanceStyles.includes(body.danceStyle)) {
      return res.status(400).json({
        message: "Please select a valid dance style.",
      });
    }

    const selectedBatch = await Batch.findOne({
      batchName: cleanText(body.batchName),
      danceStyle: body.danceStyle,
      status: "Active",
    });

    if (!selectedBatch) {
      return res.status(400).json({
        message: "Selected batch is invalid or inactive for this dance style.",
      });
    }

    if (!allowedExamNames.includes(body.examYear)) {
      return res.status(400).json({
        message: "Please select a valid exam name.",
      });
    }

    if (!allowedBranches.includes(body.branch)) {
      return res.status(400).json({
        message: "Please select a valid branch.",
      });
    }

    if (!["Single", "Married"].includes(body.maritalStatus)) {
      return res.status(400).json({
        message: "Please select a valid marital status.",
      });
    }

    const phone = cleanText(body.phone).replace(/\D/g, "");

    if (!/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({
        message: "Enter a valid 10-digit Indian mobile number.",
      });
    }

    const email = cleanText(body.email).toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        message: "Enter a valid email address.",
      });
    }

    if (!isValidDate(cleanText(body.dob))) {
      return res.status(400).json({
        message: "Please enter a valid date of birth.",
      });
    }

    if (String(body.termsAccepted) !== "true") {
      return res.status(400).json({
        message: "Please accept the Terms and Conditions.",
      });
    }

    const photo = files.photo?.[0];
    const birthCertificate = files.birthCertificate?.[0];
    const marriageCertificate = files.marriageCertificate?.[0];

    if (!photo) {
      return res.status(400).json({
        message: "Please upload your photo.",
      });
    }

    if (!birthCertificate) {
      return res.status(400).json({
        message: "Please upload your birth certificate.",
      });
    }

    if (photo.size > MAX_PHOTO_SIZE) {
      return res.status(400).json({
        message: "Photo size must be 2 MB or less.",
      });
    }

    let photoMetadata;

    try {
      photoMetadata = await sharp(photo.buffer).metadata();
    } catch {
      return res.status(400).json({
        message: "Photo file is not a valid image.",
      });
    }

    if (
      !["jpeg", "png", "webp"].includes(photoMetadata.format) ||
      photoMetadata.width !== 250 ||
      photoMetadata.height !== 250
    ) {
      return res.status(400).json({
        message:
          "Photo must be a JPEG, PNG, or WebP image exactly 250 × 250 pixels.",
      });
    }
    if (!isPdf(birthCertificate)) {
      return res.status(400).json({
        message: "Birth certificate must be a valid PDF of 500 KB or less.",
      });
    }

    if (body.maritalStatus === "Married" && !marriageCertificate) {
      return res.status(400).json({
        message: "Marriage certificate is required for married students.",
      });
    }

    if (marriageCertificate && !isPdf(marriageCertificate)) {
      return res.status(400).json({
        message: "Marriage certificate must be a valid PDF of 500 KB or less.",
      });
    }

    // The form has no separate program field.
    // Use danceStyle for the program value.
    const program = cleanText(body.danceStyle);

    const userId = req.user?._id || req.user?.id || req.userId;


    if (!userId) {
      return res.status(401).json({
        message: "Authentication required.",
      });
    }

    const applicationData = {
      user: userId,
      fullName: cleanText(body.fullName),
      dob: cleanText(body.dob),
      email,
      maritalStatus: body.maritalStatus,
      phone,
      fatherName: cleanText(body.fatherName),
      motherName: cleanText(body.motherName),
      permanentAddress: cleanText(body.permanentAddress),
      currentAddress: cleanText(body.currentAddress),
      program,
      batchName: cleanText(body.batchName),
      danceStyle: cleanText(body.danceStyle),
      examYear: cleanText(body.examYear),
      branch: cleanText(body.branch),
      applicationStatus: "Pending",
      description,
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
    };

    if (body.maritalStatus === "Married" && marriageCertificate) {
      applicationData.marriageCertificate = {
        data: marriageCertificate.buffer,
        contentType: marriageCertificate.mimetype,
        originalName: marriageCertificate.originalname,
      };
    }

    const session = await mongoose.startSession();

    let application;

    try {
      await session.withTransaction(async () => {

        // 1. Create Application
        const [newApplication] = await Application.create(
          [applicationData],
          { session }
        );

        application = newApplication;

        // 2. Create independent Exam History
        await StudentExamHistory.create(
          [
            {
              user: userId,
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

              description: application.description,
              termsAccepted: application.termsAccepted,

              // Independent document copies
              photo: {
                data: Buffer.from(application.photo.data),
                contentType: application.photo.contentType,
                originalName: application.photo.originalName,
              },

              birthCertificate: {
                data: Buffer.from(application.birthCertificate.data),
                contentType: application.birthCertificate.contentType,
                originalName: application.birthCertificate.originalName,
              },

              marriageCertificate: application.marriageCertificate
                ? {
                  data: Buffer.from(application.marriageCertificate.data),
                  contentType: application.marriageCertificate.contentType,
                  originalName: application.marriageCertificate.originalName,
                }
                : undefined,

              applicationStatus: "Pending",
              submittedAt: application.createdAt || new Date(),
            },
          ],
          { session }
        );

        // 3. Update User
        const user = await User.findById(userId).session(session);

        if (!user) {
          throw new Error("User account not found.");
        }

        user.application_status = "Pending";
        user.status = "Pending";

        await user.save({ session });
      });
console.log("APPLICATION ID:", application?._id);

const historyCheck = await StudentExamHistory.findOne({
    originalApplicationId: application._id,
});

console.log(
    "STUDENT EXAM HISTORY:",
    historyCheck ? "SAVED SUCCESSFULLY" : "NOT FOUND"
);
    } finally {
      await session.endSession();
    }

    return res.status(201).json({
      message: "Application submitted successfully.",
      applicationId: application._id,
    });
  })
);

router.use((err, req, res, next) => {
  console.error("Application route error:", err);

  return res.status(500).json({
    message: "Application submission failed. Please check the backend server.",
  });
});

export default router;
