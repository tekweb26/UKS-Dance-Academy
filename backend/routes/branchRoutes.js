
import express from "express";
import Branch from "../models/Branch.js";
import adminAuth from "../middleware/adminAuth.js";

const router = express.Router();

router.use(adminAuth);

// Get all branches
router.get("/", async (req, res) => {
    try {
        const branches = await Branch.find().sort({ id: 1 });

        return res.status(200).json({
            success: true,
            branches,
        });
    } catch (error) {
        console.error("Get branches error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch branches",
        });
    }
});

// Add branch
router.post("/", async (req, res) => {
    try {
        const { branch_name, address, phone } = req.body;

        if (!branch_name?.trim() || !address?.trim() || !phone?.trim()) {
            return res.status(400).json({
                success: false,
                message: "All fields are required",
            });
        }

        if (!/^[6-9]\d{9}$/.test(phone)) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid 10-digit mobile number",
            });
        }

        const lastBranch = await Branch.findOne().sort({ id: -1 });
        const nextId = lastBranch ? Number(lastBranch.id) + 1 : 1;

        const branch = await Branch.create({
            _id: nextId,
            id: nextId,
            branch_name: branch_name.trim(),
            address: address.trim(),
            phone,
            status: "Active",
        });

        return res.status(201).json({
            success: true,
            message: "Branch added successfully",
            branch,
        });
    } catch (error) {
        console.error("Add branch error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to add branch",
        });
    }
});

// Update branch details and status
router.put("/:id", async (req, res) => {
    try {
        const { branch_name, address, phone, status } = req.body;

        const updateData = {};

        if (branch_name !== undefined) {
            if (!branch_name.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Branch name is required",
                });
            }

            updateData.branch_name = branch_name.trim();
        }

        if (address !== undefined) {
            updateData.address = address.trim();
        }

        if (phone !== undefined) {
            if (!/^[6-9]\d{9}$/.test(phone)) {
                return res.status(400).json({
                    success: false,
                    message: "Enter a valid 10-digit mobile number",
                });
            }

            updateData.phone = phone;
        }

        if (status !== undefined) {
            if (!["Active", "Inactive"].includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Status must be Active or Inactive",
                });
            }

            updateData.status = status;
        }

        const branch = await Branch.findOneAndUpdate(
            { id: Number(req.params.id) },
            { $set: updateData },
            {
                new: true,
                runValidators: true,
            }
        );

        if (!branch) {
            return res.status(404).json({
                success: false,
                message: "Branch not found",
            });
        }

        return res.status(200).json({
            success: true,
            message:
                status === "Active"
                    ? "Branch activated successfully"
                    : status === "Inactive"
                    ? "Branch deactivated successfully"
                    : "Branch updated successfully",
            branch,
        });
    } catch (error) {
        console.error("Update branch error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update branch",
        });
    }
});

// Delete branch
router.delete("/:id", async (req, res) => {
    try {
        const branch = await Branch.findOneAndDelete({
            id: Number(req.params.id),
        });

        if (!branch) {
            return res.status(404).json({
                success: false,
                message: "Branch not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Branch deleted successfully",
        });
    } catch (error) {
        console.error("Delete branch error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete branch",
        });
    }
});

export default router;
