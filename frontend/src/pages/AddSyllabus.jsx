
import { useState } from "react";
import "./AddSyllabus.css";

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

export default function AddSyllabus({ onSuccess }) {
    const [formData, setFormData] = useState({
        examYear: "",
        syllabusTitle: "",
        danceStyle: "",
        syllabusType: "",
        externalUrl: "",
    });

    const [syllabusFile, setSyllabusFile] = useState(null);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
            ...(name === "danceStyle" ? { examYear: "" } : {}),
        }));

        setMessage("");
    };

    const handleFileChange = (e) => {
        const file = e.target.files?.[0] || null;

        if (file && file.size > 50 * 1024 * 1024) {
            setMessage("File size must be less than 50 MB.");
            e.target.value = "";
            setSyllabusFile(null);
            return;
        }

        setSyllabusFile(file);
        setMessage("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage("");

        if (formData.syllabusType === "Upload File" && !syllabusFile) {
            setMessage("Please select a file.");
            return;
        }

        if (
            formData.syllabusType === "External URL/Video Link" &&
            !formData.externalUrl.trim()
        ) {
            setMessage("Please enter a URL.");
            return;
        }

        try {
            setLoading(true);

            const token = localStorage.getItem("token");
            const submissionData = new FormData();

            submissionData.append("examYear", formData.examYear);
            submissionData.append("syllabusTitle", formData.syllabusTitle);
            submissionData.append("danceStyle", formData.danceStyle);
            submissionData.append("syllabusType", formData.syllabusType);
            submissionData.append("externalUrl", formData.externalUrl);

            if (syllabusFile) {
                submissionData.append("file", syllabusFile);
            }

            const response = await fetch("/api/syllabus", {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
                body: submissionData,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to add syllabus.");
            }

            // Navigate to the selected Syllabus List
            onSuccess?.(formData.danceStyle, formData.examYear);

            setFormData({
                examYear: "",
                syllabusTitle: "",
                danceStyle: "",
                syllabusType: "",
                externalUrl: "",
            });

            setSyllabusFile(null);

            e.target.reset();

        } catch (error) {
            console.error("Add syllabus error:", error);
            setMessage(error.message || "Server connection failed.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="add-syllabus-page">
            <div className="syllabus-form-card">
                <h2>Syllabus Form</h2>
                <p>Add new syllabus details</p>

                <form onSubmit={handleSubmit}>
                    <div className="syllabus-form-group">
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

                    <div className="syllabus-form-group">
                        <label>Exam Year</label>
                        <select
                            name="examYear"
                            value={formData.examYear}
                            onChange={handleChange}
                            required
                            disabled={!formData.danceStyle}
                        >
                            <option value="">Select Exam Year</option>
                            {(examOptions[formData.danceStyle] || []).map((exam) => (
                                <option key={exam} value={exam}>
                                    {exam}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="syllabus-form-group">
                        <label>Syllabus Title</label>
                        <input
                            type="text"
                            name="syllabusTitle"
                            placeholder="Enter Syllabus Title"
                            value={formData.syllabusTitle}
                            onChange={handleChange}
                            required
                        />
                    </div>

                    <div className="syllabus-form-group">
                        <label>Type of Syllabus</label>
                        <select
                            name="syllabusType"
                            value={formData.syllabusType}
                            onChange={(e) => {
                                handleChange(e);
                                setSyllabusFile(null);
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

                    {formData.syllabusType === "Upload File" && (
                        <div className="syllabus-form-group">
                            <label>Upload Syllabus File</label>
                            <input
                                id="syllabus-file"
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

                    {formData.syllabusType === "External URL/Video Link" && (
                        <div className="syllabus-form-group">
                            <label>External URL / Video Link</label>
                            <input
                                type="url"
                                name="externalUrl"
                                placeholder="Enter URL or Video Link"
                                value={formData.externalUrl}
                                onChange={handleChange}
                                required
                            />
                        </div>
                    )}

                    {message && (
                        <p className="syllabus-form-message" role="status">
                            {message}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="syllabus-submit-btn"
                        disabled={loading}
                    >
                        {loading ? "Submitting..." : "Submit Syllabus"}
                    </button>
                </form>
            </div>
        </div>
    );
}
