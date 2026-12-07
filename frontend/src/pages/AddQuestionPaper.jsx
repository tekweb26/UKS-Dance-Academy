import { useState } from "react";
import "./AddQuestionPaper.css";

const examOptions = {
    Kathak: [
        "Prarambhik",
        "Praveshika Pratham",
        "Praveshika Purna",
        "Madhyama Pratham",
        "Madhyama Purna",
        "Visharad Pratham",
        "Visharad Purna",
    ],
    Bharatanatyam: [
        "Prarambhik",
        "Praveshika Pratham",
        "Praveshika Purna",
        "Madhyama Pratham",
        "Madhyama Purna",
        "Visharad Pratham",
        "Visharad Purna",
    ],
    Odissi: [
        "Prarambhik",
        "Praveshika Pratham",
        "Praveshika Purna",
        "Madhyama Pratham",
        "Madhyama Purna",
        "Visharad Pratham",
        "Visharad Purna",
    ],
};

export default function AddQuestionPaper({ onSuccess }) {
    const [formData, setFormData] = useState({
        examYear: "",
        title: "",
        danceStyle: "",
        type: "",
        externalUrl: "",
    });

    const [selectedFile, setSelectedFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");

    function handleChange(e) {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
            ...(name === "danceStyle" ? { examYear: "" } : {}),
        }));

        setMessage("");
    }

    function handleFileChange(e) {
        const file = e.target.files?.[0] || null;

        if (file && file.size > 50 * 1024 * 1024) {
            setMessage("File size must be less than 50 MB.");
            e.target.value = "";
            setSelectedFile(null);
            return;
        }

        setSelectedFile(file);
        setMessage("");
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setMessage("");

        if (formData.type === "Upload File" && !selectedFile) {
            setMessage("Please select a file.");
            return;
        }

        if (
            formData.type === "External URL/Video Link" &&
            !formData.externalUrl.trim()
        ) {
            setMessage("Please enter an external URL.");
            return;
        }

        const data = new FormData();

        data.append("examYear", formData.examYear);
        data.append("title", formData.title);
        data.append("danceStyle", formData.danceStyle);
        data.append("type", formData.type);
        data.append("externalUrl", formData.externalUrl);

        if (selectedFile) {
            data.append("file", selectedFile);
        }

        try {
            setLoading(true);

            const token = localStorage.getItem("token");

            const response = await fetch("/api/question-papers", {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                body: data,
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Failed to add question paper."
                );
            }

            //when submiit successfully open that relative list page.
            onSuccess?.(formData.danceStyle, formData.examYear);

            setFormData({
                examYear: "",
                title: "",
                danceStyle: "",
                type: "",
                externalUrl: "",
            });

            setSelectedFile(null);

            const fileInput = document.getElementById("question-paper-file");
            if (fileInput) fileInput.value = "";

        } catch (error) {
            setMessage(error.message || "Something went wrong.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="add-question-paper-page">
            <div className="add-question-paper-card">
                <div className="add-question-paper-heading">
                    <h2>Add Question Paper</h2>
                    <p>Add question papers for the selected exam year.</p>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="question-paper-form-group">
                        <label>Dance Style</label>
                        <select
                            name="danceStyle"
                            value={formData.danceStyle}
                            onChange={handleChange}
                            required
                        >
                            <option value="">Select Dance Style</option>
                            <option value="Kathak">Kathak</option>
                            <option value="Bharatanatyam">Bharatanatyam</option>
                            <option value="Odissi">Odissi</option>
                        </select>
                    </div>

                    <div className="question-paper-form-group">
                        <label>Exam Year</label>
                        <select
                            name="examYear"
                            value={formData.examYear}
                            onChange={handleChange}
                            required
                            disabled={!formData.danceStyle}
                        >
                            <option value="">Select Exam Year</option>
                            {(examOptions[formData.danceStyle] || []).map((year) => (
                                <option key={year} value={year}>
                                    {year}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="question-paper-form-group">
                        <label>Question Paper Title</label>
                        <input
                            type="text"
                            name="title"
                            value={formData.title}
                            onChange={handleChange}
                            placeholder="Enter question paper title"
                            required
                        />
                    </div>

                    <div className="question-paper-form-group">
                        <label>Type of Question Paper</label>
                        <select
                            name="type"
                            value={formData.type}
                            onChange={(e) => {
                                handleChange(e);
                                setSelectedFile(null);
                            }}
                            required
                        >
                            <option value="">Select Type</option>
                            <option value="Upload File">Upload File</option>
                            <option value="External URL/Video Link">
                                External URL/Video Link
                            </option>
                        </select>
                    </div>

                    {formData.type === "Upload File" && (
                        <div className="question-paper-form-group">
                            <label>Upload Question Paper</label>
                            <input
                                id="question-paper-file"
                                type="file"
                                accept=".pdf,.doc,.docx"
                                onChange={handleFileChange}
                                required
                            />
                            <small>
                                Allowed formats: PDF, DOC, DOCX. Maximum size: 50 MB.
                            </small>
                        </div>
                    )}

                    {formData.type === "External URL/Video Link" && (
                        <div className="question-paper-form-group">
                            <label>External URL / Video Link</label>
                            <input
                                type="url"
                                name="externalUrl"
                                value={formData.externalUrl}
                                onChange={handleChange}
                                placeholder="https://example.com"
                                required
                            />
                        </div>
                    )}

                    {message && (
                        <p className="question-paper-form-message" role="status">
                            {message}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="question-paper-submit-button"
                        disabled={loading}
                    >
                        {loading ? "Submitting..." : "Submit Question Paper"}
                    </button>
                </form>
            </div>
        </div>
    );
}