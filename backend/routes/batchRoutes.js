
import express from "express";
import mongoose from "mongoose";

import Batch from "../models/Batch.js";
import BatchSchedule from "../models/BatchSchedule.js";
import BatchEnrollment from "../models/BatchEnrollment.js";
import StudentExamHistory from "../models/StudentExamHistory.js";
import User from "../models/User.js";
import Branch from "../models/Branch.js";

import auth from "../middleware/auth.js";
import adminAuth from "../middleware/adminAuth.js";

const router = express.Router();

const allowedDays = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

const validateSchedule = (schedule) => {
    if (!Array.isArray(schedule) || schedule.length === 0) {
        return "Please add at least one schedule.";
    }

    const usedDays = new Set();

    for (const item of schedule) {
        if (!allowedDays.includes(item.day)) {
            return "Invalid schedule day.";
        }

        if (usedDays.has(item.day)) {
            return `Duplicate schedule for ${item.day}.`;
        }

        usedDays.add(item.day);

        const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

        if (
            !timePattern.test(item.startTime) ||
            !timePattern.test(item.endTime)
        ) {
            return "Time must be in 24-hour format, for example 18:00.";
        }

        if (item.endTime <= item.startTime) {
            return `End time must be after start time on ${item.day}.`;
        }
    }

    return null;
};

const saveBatchSchedules = async (batchId, schedule) => {
    await BatchSchedule.deleteMany({ batch: batchId });

    await BatchSchedule.insertMany(
        schedule.map((item) => ({
            batch: batchId,
            day: item.day,
            startTime: item.startTime,
            endTime: item.endTime,
        }))
    );
};




router.get("/available", auth, async (req, res) => {
    try {
        const { danceStyle, branch } = req.query;

        const filter = { status: "Active" };

        if (danceStyle) {
            const allowedStyles = ["Kathak", "Bharatanatyam", "Odissi"];

            if (!allowedStyles.includes(danceStyle)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid dance style",
                });
            }

            filter.danceStyle = danceStyle;
        }

        if (branch) {
            const selectedBranch = await Branch.findOne({
                branch_name: branch.trim(),
                $or: [
                    { status: "Active" },
                    { status: { $exists: false } },
                ],
            });

            if (!selectedBranch) {
                return res.json({ success: true, batches: [] });
            }

            filter.branch = selectedBranch.branch_name;
        } else {
            const activeBranches = await Branch.find({
                $or: [
                    { status: "Active" },
                    { status: { $exists: false } },
                ],
            }).select("branch_name");

            filter.branch = {
                $in: activeBranches.map((item) => item.branch_name),
            };
        }

        const batches = await Batch.find(filter)
            .select("batchName danceStyle branch monthlyFee status")
            .sort({ batchName: 1 })
            .lean();

        const batchIds = batches.map((batch) => batch._id);

        const schedules = await BatchSchedule.find({
            batch: { $in: batchIds },
        }).sort({ day: 1 }).lean();

        const scheduleMap = new Map();

        for (const item of schedules) {
            const key = String(item.batch);

            if (!scheduleMap.has(key)) {
                scheduleMap.set(key, []);
            }

            scheduleMap.get(key).push({
                day: item.day,
                startTime: item.startTime,
                endTime: item.endTime,
            });
        }

        const result = batches.map((batch) => ({
            ...batch,
            schedule: scheduleMap.get(String(batch._id)) || [],
        }));

        return res.json({
            success: true,
            batches: result,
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
        const batches = await Batch.find()
            .sort({ createdAt: -1 })
            .lean();

        const batchIds = batches.map((batch) => batch._id);

        const [counts, schedules] = await Promise.all([
            BatchEnrollment.aggregate([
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
            ]),
            BatchSchedule.find({
                batch: { $in: batchIds },
            }).lean(),
        ]);

        const countMap = new Map(
            counts.map((item) => [String(item._id), item.count])
        );

        const scheduleMap = new Map();

        for (const item of schedules) {
            const key = String(item.batch);

            if (!scheduleMap.has(key)) {
                scheduleMap.set(key, []);
            }

            scheduleMap.get(key).push({
                day: item.day,
                startTime: item.startTime,
                endTime: item.endTime,
            });
        }

        const result = batches.map((batch) => ({
            ...batch,
            studentCount: countMap.get(String(batch._id)) || 0,
            schedule: scheduleMap.get(String(batch._id)) || [],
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
            schedule,
            teacherName,
            teacherPhone,
            monthlyFee,
            maxStudents,
            status,
        } = req.body;

        if (
            !batchName ||
            !danceStyle ||
            !branch ||
            !teacherName ||
            !teacherPhone ||
            monthlyFee === undefined ||
            monthlyFee === null ||
            monthlyFee === "" ||
            !Number.isFinite(Number(monthlyFee)) ||
            Number(monthlyFee) < 0
        ) {
            return res.status(400).json({
                message: "Please fill all required batch details.",
            });
        }

        const scheduleError = validateSchedule(schedule);

        if (scheduleError) {
            return res.status(400).json({ message: scheduleError });
        }

        const batch = await Batch.create({
            batchName: batchName.trim(),
            danceStyle,
            branch: branch.trim(),
            teacherName: teacherName.trim(),
            teacherPhone,
            monthlyFee: Number(monthlyFee),
            maxStudents: Number(maxStudents || 20),
            status: status || "Active",
        });

        try {
            await saveBatchSchedules(batch._id, schedule);
        } catch (scheduleError) {
            await Batch.findByIdAndDelete(batch._id);
            throw scheduleError;
        }

        const savedSchedule = await BatchSchedule.find({
            batch: batch._id,
        }).lean();

        return res.status(201).json({
            success: true,
            message: "Batch added successfully",
            batch: {
                ...batch.toObject(),
                schedule: savedSchedule,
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
      .populate("student", "id name email status application_status")
      .sort({ joinedAt: -1 })
      .lean();

    const validEnrollments = enrollments.filter(
      (item) => item.student
    );

    const studentIds = validEnrollments.map(
      (item) => item.student._id
    );

    const histories = await StudentExamHistory.find({
      user: { $in: studentIds },
      applicationStatus: "Approved",
    })
      .sort({ submittedAt: -1, createdAt: -1 })
      .lean();

    const historyMap = new Map();

    for (const history of histories) {
      const key = String(history.user);

      if (!historyMap.has(key)) {
        historyMap.set(key, history);
      }
    }

    const students = validEnrollments.map((enrollment) => {
      const student = enrollment.student;
      const history = historyMap.get(String(student._id));

      return {
        enrollmentId: enrollment._id,
        studentId: student._id,
        studentNumber: student.id,
        name: student.name,
        email: student.email,
        phone: history?.phone || "-",
        danceStyle: history?.danceStyle || "-",
        branch: history?.branch || "-",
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
    return res.status(500).json({ message: error.message });
  }
});

// Students eligible for this batch

router.get("/:id/eligible-students", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid batch ID" });
    }

    const batch = await Batch.findById(req.params.id);

    if (!batch) {
      return res.status(404).json({ message: "Batch not found" });
    }

    const users = await User.find({
      is_admin: 0,
      status: "Active",
      application_status: "Approved",
    }).select("name email id status application_status");

    const userIds = users.map((user) => user._id);

    const histories = await StudentExamHistory.find({
      user: { $in: userIds },
      applicationStatus: "Approved",
      danceStyle: batch.danceStyle,
      branch: batch.branch,
    })
      .sort({ submittedAt: -1, createdAt: -1 })
      .lean();

    const historyMap = new Map();

    for (const history of histories) {
      const key = String(history.user);

      if (!historyMap.has(key)) {
        historyMap.set(key, history);
      }
    }

    // कोणत्याही Batch मध्ये Active असलेले विद्यार्थी वगळा.
    const activeEnrollments = await BatchEnrollment.find({
      student: { $in: userIds },
      status: "Active",
    }).select("student");

    const activeStudentIds = new Set(
      activeEnrollments.map((item) => String(item.student))
    );

    const students = users
      .filter((user) => {
        return (
          historyMap.has(String(user._id)) &&
          !activeStudentIds.has(String(user._id))
        );
      })
      .map((user) => {
        const history = historyMap.get(String(user._id));

        const feeType = history.feeType;

        const feeAmount =
          feeType === "Quarterly"
            ? Number(batch.monthlyFee) * 3
            : Number(batch.monthlyFee);

        return {
          _id: user._id,
          id: user.id,
          name: user.name,
          email: user.email,
          phone: history.phone || "-",
          danceStyle: history.danceStyle,
          branch: history.branch,
          examYear: history.examYear,
          feeType,
          feeAmount,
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
      return res.status(400).json({
        message: "Invalid batch or student ID",
      });
    }

    const batch = await Batch.findById(req.params.id);

    if (!batch) {
      return res.status(404).json({ message: "Batch not found" });
    }

    if (batch.status !== "Active") {
      return res.status(400).json({
        message: "This batch is inactive",
      });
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

    // एका Student ला एकच Active Batch.
    const existingEnrollment = await BatchEnrollment.findOne({
      student: student._id,
      status: "Active",
    });

    if (existingEnrollment) {
      return res.status(409).json({
        message:
          "This student is already enrolled in an active batch. Remove the existing enrollment first.",
      });
    }

    const latestHistory = await StudentExamHistory.findOne({
      user: student._id,
      applicationStatus: "Approved",
      danceStyle: batch.danceStyle,
      branch: batch.branch,
    }).sort({ submittedAt: -1, createdAt: -1 });

    if (
      !latestHistory ||
      !["Monthly", "Quarterly"].includes(latestHistory.feeType)
    ) {
      return res.status(400).json({
        message:
          "Student's approved exam history or fee type was not found.",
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

    const feeType = latestHistory.feeType;

    const feeAmount =
      feeType === "Quarterly"
        ? Number(batch.monthlyFee) * 3
        : Number(batch.monthlyFee);

    if (!Number.isFinite(feeAmount) || feeAmount < 0) {
      return res.status(400).json({
        message: "Invalid batch fee amount",
      });
    }

    const enrollment = await BatchEnrollment.create({
      batch: batch._id,
      student: student._id,
      feeType,
      feeAmount,
      joinedAt: new Date(),
      status: "Active",
    });

    return res.status(201).json({
      success: true,
      message: "Student added to batch successfully",
      enrollment,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message:
          "This student is already enrolled in an active batch.",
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
      "teacherName",
      "teacherPhone",
      "monthlyFee",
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

      if (
        !Number.isFinite(updates.monthlyFee) ||
        updates.monthlyFee < 0
      ) {
        return res.status(400).json({
          message: "Please enter a valid monthly fee.",
        });
      }
    }

    if (updates.maxStudents !== undefined) {
      updates.maxStudents = Number(updates.maxStudents);

      if (
        !Number.isInteger(updates.maxStudents) ||
        updates.maxStudents < 1
      ) {
        return res.status(400).json({
          message: "Maximum students must be at least 1.",
        });
      }
    }

    let schedule;

    if (req.body.schedule !== undefined) {
      const scheduleError = validateSchedule(req.body.schedule);

      if (scheduleError) {
        return res.status(400).json({
          message: scheduleError,
        });
      }

      schedule = req.body.schedule;
    }

    const batch = await Batch.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    if (!batch) {
      return res.status(404).json({
        message: "Batch not found",
      });
    }

    if (schedule !== undefined) {
      await saveBatchSchedules(batch._id, schedule);
    }

    const savedSchedule = await BatchSchedule.find({
      batch: batch._id,
    }).lean();

    return res.json({
      success: true,
      message: "Batch updated successfully",
      batch: {
        ...batch.toObject(),
        schedule: savedSchedule,
      },
    });
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
});


// Delete batch and its enrollments

router.delete("/:id", async (req, res) => {
  try {
    const batch = await Batch.findByIdAndUpdate(
      req.params.id,
      { status: "Inactive" },
      { new: true }
    );

    if (!batch) {
      return res.status(404).json({
        message: "Batch not found",
      });
    }

    return res.json({
      success: true,
      message:
        "Batch deactivated successfully. Student and fee history preserved.",
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    });
  }
});

export default router;