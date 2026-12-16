
import express from "express";
import mongoose from "mongoose";

import User from "../models/User.js";
import StudentProfile from "../models/StudentProfile.js";
import StudentExamHistory from "../models/StudentExamHistory.js";
import BatchEnrollment from "../models/BatchEnrollment.js";

import adminAuth from "../middleware/adminAuth.js";

const router = express.Router();

router.use(adminAuth);

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function isValidPhone(phone) {
  return /^[6-9]\d{9}$/.test(phone);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ==================== GET ALL STUDENTS ====================

router.get("/", async (req, res) => {
  try {
    const students = await User.find({
      application_status: "Approved",
    })
      .select("-password -remember_token")
      .sort({ createdAt: -1 })
      .lean();

    const studentIds = students.map((student) => student._id);

    const [profiles, histories] = await Promise.all([
      StudentProfile.find({
        user: { $in: studentIds },
      }).lean(),

      StudentExamHistory.find({
        user: { $in: studentIds },
      })
        .sort({ submittedAt: -1 })
        .lean(),
    ]);

    const profileMap = new Map(
      profiles.map((profile) => [
        String(profile.user),
        profile,
      ])
    );

    const historyMap = new Map();

    histories.forEach((history) => {
      const userId = String(history.user);

      if (!historyMap.has(userId)) {
        historyMap.set(userId, []);
      }

      historyMap.get(userId).push(history);
    });

    const result = students.map((student) => ({
      ...student,
      profile: profileMap.get(String(student._id)) || null,
      examHistory: historyMap.get(String(student._id)) || [],
    }));

    return res.status(200).json({
      success: true,
      count: result.length,
      students: result,
    });
  } catch (error) {
    console.error("Get Students Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch students.",
    });
  }
});

// ==================== GET SINGLE STUDENT ====================

router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID.",
      });
    }

    const student = await User.findOne({
      _id: id,
      application_status: "Approved",
    })
      .select("-password -remember_token")
      .lean();

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found.",
      });
    }

    const [profile, examHistory, activeEnrollment] =
      await Promise.all([
        StudentProfile.findOne({ user: id }).lean(),

        StudentExamHistory.find({ user: id })
          .sort({ submittedAt: -1 })
          .lean(),

        BatchEnrollment.findOne({
          student: id,
          status: "Active",
        })
          .populate("batch")
          .lean(),
      ]);

    return res.status(200).json({
      success: true,
      student: {
        ...student,
        profile: profile || null,
        examHistory,
        activeEnrollment: activeEnrollment || null,
      },
    });
  } catch (error) {
    console.error("Get Single Student Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch student details.",
    });
  }
});

// ==================== UPDATE STUDENT PERSONAL DETAILS ====================

router.put("/:id", async (req, res) => {
  const session = await mongoose.startSession();

  try {
    const { id } = req.params;
    const body = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID.",
      });
    }

    const student = await User.findOne({
      _id: id,
      application_status: "Approved",
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found.",
      });
    }

    const name = cleanText(body.name);
    const email = cleanText(body.email).toLowerCase();

    const dob = cleanText(body.dob);
    const maritalStatus = cleanText(body.maritalStatus);
    const phone = cleanText(body.phone).replace(/\D/g, "");

    const fatherName = cleanText(body.fatherName);
    const motherName = cleanText(body.motherName);

    const permanentAddress = cleanText(body.permanentAddress);
    const currentAddress = cleanText(body.currentAddress);

    if (!name || name.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid student name.",
      });
    }

    if (!isValidEmail(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
    }

    if (!isValidPhone(phone)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 10-digit mobile number.",
      });
    }

    if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid date of birth.",
      });
    }

    if (!["Single", "Married"].includes(maritalStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid marital status.",
      });
    }

    if (
      !fatherName ||
      !motherName ||
      !permanentAddress ||
      !currentAddress
    ) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required personal details.",
      });
    }

    await session.withTransaction(async () => {
      // UPDATE USER

      student.name = name;
      student.email = email;

      await student.save({ session });

      // UPDATE OR CREATE STUDENT PROFILE

      await StudentProfile.findOneAndUpdate(
        { user: student._id },
        {
          $set: {
            dob,
            maritalStatus,
            phone,
            fatherName,
            motherName,
            permanentAddress,
            currentAddress,
          },
          $setOnInsert: {
            user: student._id,
          },
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
          session,
        }
      );
    });

    return res.status(200).json({
      success: true,
      message: "Student details updated successfully.",
    });
  } catch (error) {
    console.error("Update Student Error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to update student details.",
    });
  } finally {
    await session.endSession();
  }
});

// ==================== CHANGE STUDENT STATUS ====================

router.patch("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID.",
      });
    }

    if (!["Active", "Inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be Active or Inactive.",
      });
    }

    const student = await User.findOne({
      _id: id,
      application_status: "Approved",
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found.",
      });
    }

    student.status = status;

    await student.save();

    return res.status(200).json({
      success: true,
      message: `Student ${status.toLowerCase()} successfully.`,
      status: student.status,
    });
  } catch (error) {
    console.error("Change Student Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to change student status.",
    });
  }
});

export default router;
