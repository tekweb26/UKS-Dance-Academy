
import mongoose from "mongoose";

const branchSchema = new mongoose.Schema(
    {
        _id: Number,
        id: Number,

        branch_name: {
            type: String,
            required: true,
            trim: true,
        },

        address: {
            type: String,
            default: "",
        },

        phone: {
            type: String,
            default: "",
        },

        status: {
            type: String,
            enum: ["Active", "Inactive"],
            default: "Active",
        },
    },
    {
        timestamps: false,
        versionKey: false,
        collection: "branches",
    }
);

const Branch =
    mongoose.models.Branch ||
    mongoose.model("Branch", branchSchema);

export default Branch;
