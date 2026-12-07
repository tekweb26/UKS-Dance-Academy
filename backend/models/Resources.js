import mongoose from "mongoose";

const resourcesSchema = new mongoose.Schema(
    {
        examYear: {
            type: String,
            required: true,
        },
        title: {
            type: String,
            required: true,
        },
        danceStyle: {
            type: String,
             enum: ["Kathak", "Bharatanatyam", "Odissi"],
            required: true,
        },
        type: {
            type: String,
            required: true,
        },
        externalUrl: {
            type: String,
            default: "",
        },
        fileName: {
            type: String,
            default: "",
        },
        filePath: {
            type: String,
            default: "",
        },
    },
    {
        timestamps: true,
    }
);

const Resources = mongoose.model("Resources", resourcesSchema);

export default Resources;