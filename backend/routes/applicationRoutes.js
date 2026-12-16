
import express from "express";
import Application from "../models/Application.js";
import User from "../models/User.js";
import StudentExamHistory from "../models/StudentExamHistory.js";
import Branch from "../models/Branch.js";
import Batch from "../models/Batch.js";
import mongoose from "mongoose";
import auth from "../middleware/auth.js";

const router = express.Router();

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

    const applications = await Application.find({
      user: userId,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      applications,
    });
  })
);

// ==================== SUBMIT APPLICATION ====================

router.post(
  "/",
  auth,
  asyncHandler(async (req, res) => {
    const body = req.body || {};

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
      ["feeType", 20],
    ];

    for (const [field, maxLength] of requiredFields) {
      const error = requiredText(body, field, maxLength);

      if (error) {
        return res.status(400).json({
          success: false,
          message: error,
        });
      }
    }

    const description = cleanText(body.description);

    if (description.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Description must not exceed 2000 characters.",
      });
    }

    const allowedDanceStyles = [
      "Kathak",
      "Bharatanatyam",
      "Odissi",
    ];

    if (!allowedDanceStyles.includes(body.danceStyle)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid dance style.",
      });
    }

    const allowedExamNames = [
      "Prarambhik",
      "Praveshika Pratham",
      "Praveshika Purna",
      "Madhyama Pratham",
      "Madhyama Purna",
      "Visharad Pratham",
      "Visharad Purna",
    ];

    if (!allowedExamNames.includes(body.examYear)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid exam name.",
      });
    }

    if (!["Monthly", "Quarterly"].includes(body.feeType)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid fee type.",
      });
    }

    if (!["Single", "Married"].includes(body.maritalStatus)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid marital status.",
      });
    }

    const phone = cleanText(body.phone).replace(/\D/g, "");

    if (!/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 10-digit Indian mobile number.",
      });
    }

    const email = cleanText(body.email).toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
    }

    const dob = cleanText(body.dob);

    if (!isValidDate(dob)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid date of birth.",
      });
    }

    if (String(body.termsAccepted) !== "true") {
      return res.status(400).json({
        success: false,
        message: "Please accept the Terms and Conditions.",
      });
    }

    const userId = req.user?._id || req.user?.id || req.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found.",
      });
    }

    const selectedBranch = await Branch.findOne({
      branch_name: cleanText(body.branch),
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
      batchName: cleanText(body.batchName),
      danceStyle: body.danceStyle,
      branch: selectedBranch.branch_name,
      status: "Active",
    });

    if (!selectedBatch) {
      return res.status(400).json({
        success: false,
        message: "Selected batch is invalid or inactive.",
      });
    }

    const session = await mongoose.startSession();

    let application;

    try {
      await session.withTransaction(async () => {
        const applicationData = {
          user: userId,

          fullName: cleanText(body.fullName),
          dob,
          email,
          maritalStatus: body.maritalStatus,
          phone,

          fatherName: cleanText(body.fatherName),
          motherName: cleanText(body.motherName),

          permanentAddress: cleanText(body.permanentAddress),
          currentAddress: cleanText(body.currentAddress),

          program: cleanText(body.danceStyle),
          batchName: cleanText(body.batchName),
          danceStyle: cleanText(body.danceStyle),
          examYear: cleanText(body.examYear),
          branch: selectedBranch.branch_name,

          feeType: body.feeType,
          description,
          termsAccepted: true,
          applicationStatus: "Pending",
        };

        // 1. CREATE APPLICATION

        const [newApplication] = await Application.create(
          [applicationData],
          { session }
        );

        application = newApplication;

        // 2. CREATE PENDING EXAM HISTORY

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

              feeType: application.feeType,
              description: application.description,
              termsAccepted: application.termsAccepted,

              applicationStatus: "Pending",
              submittedAt: application.createdAt || new Date(),
            },
          ],
          { session }
        );

        // 3. UPDATE USER STATUS ONLY FOR NEW APPLICANTS

        if (user.application_status !== "Approved") {
          user.application_status = "Pending";
          user.status = "Pending";

          await user.save({ session });
        }
      });
    } finally {
      await session.endSession();
    }

    return res.status(201).json({
      success: true,
      message: "Application submitted successfully.",
      applicationId: application._id,
    });
  })
);

// ==================== ERROR HANDLER ====================

router.use((err, req, res, next) => {
  console.error("Application route error:", err);

  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "You have already submitted an application for this exam.",
    });
  }

  return res.status(500).json({
    success: false,
    message: "Application submission failed.",
  });
});

export default router;
