import mongoose from "mongoose";

const branchSchema = new mongoose.Schema(
    {
        _id: Number,
        id: Number,
        branch_name: {
            type: String,
            required: true,
        },
        address: String,
        phone: String,
    },
    {
        timestamps: false,
        versionKey: false,
        collection: "branches",
    }
);

const Branch = mongoose.model("Branch", branchSchema);

export default Branch;