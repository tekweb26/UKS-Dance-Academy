import mongoose from "mongoose";

const syllabusSchema = new mongoose.Schema(
    {
        examYear: {
            type: String,
            required: true,
        },
        syllabusTitle: {
            type: String,
            required: true,
        },
        danceStyle: {
            type: String,
            enum: ["Kathak", "Bharatanatyam", "Odissi"],
            required: true,
        },
        syllabusType: {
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

const Syllabus = mongoose.model("Syllabus", syllabusSchema);

export default Syllabus;