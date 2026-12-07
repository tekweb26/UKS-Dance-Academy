import mongoose from "mongoose";

const batchSchema = new mongoose.Schema(
    {
        batchName: {
            type: String,
            required: true,
            trim: true,
        },
        danceStyle: {
            type: String,
            enum: ["Kathak", "Bharatanatyam", "Odissi"],
            required: true,
        },
        branch: {
            type: String,
            required: true,
            trim: true,
        },
        days: {
            type: [String],
            required: true,
            enum: [
                "Monday", "Tuesday", "Wednesday", "Thursday",
                "Friday", "Saturday", "Sunday",
            ],
            validate: {
                validator: (value) => Array.isArray(value) && value.length > 0,
                message: "Select at least one class day",
            },
        },
        startTime: {
            type: String,
            required: true,
            match: /^([01]\d|2[0-3]):[0-5]\d$/,
        },
        endTime: {
            type: String,
            required: true,
            match: /^([01]\d|2[0-3]):[0-5]\d$/,
        },
        teacherName: {
            type: String,
            required: true,
            trim: true,
        },
        teacherPhone: {
            type: String,
            required: true,
            match: /^[6-9]\d{9}$/,
        },
        feeType: {
            type: String,
            enum: ["Monthly", "Quarterly"],
            default: "Monthly",
            required: true,
        },
        monthlyFee: {
            type: Number,
            required: true,
            min: 0,
        },
        quarterlyFee: {
            type: Number,
            required: true,
            min: 0,
        },
        maxStudents: {
            type: Number,
            default: 20,
            min: 1,
        },
        status: {
            type: String,
            enum: ["Active", "Inactive"],
            default: "Active",
        },
    },
    { timestamps: true }
);

batchSchema.pre("validate", function () {
    if (this.startTime && this.endTime && this.endTime <= this.startTime) {
        this.invalidate("endTime", "End time must be after start time");
    }
});

export default mongoose.models.Batch ||
    mongoose.model("Batch", batchSchema);