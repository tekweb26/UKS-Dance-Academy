import mongoose from "mongoose";

const questionPaperSchema = new mongoose.Schema(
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

const QuestionPaper = mongoose.model("QuestionPaper", questionPaperSchema);

export default QuestionPaper;