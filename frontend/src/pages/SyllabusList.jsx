
import React, { useEffect, useState } from "react";
import axios from "axios";
import "./SyllabusList.css";

const API = `${import.meta.env.BACKEND_API_URL}/api`;

const SyllabusList = ({ examYear, danceStyle, onAddSyllabus }) => {
    const [syllabuses, setSyllabuses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [editData, setEditData] = useState({});
    const [selectedFile, setSelectedFile] = useState(null);
    const [selectedDanceStyle, setSelectedDanceStyle] = useState(
        danceStyle || "All"
    );
    const [viewingItem, setViewingItem] = useState(null);

    const fetchSyllabuses = async () => {
        try {
            const token = localStorage.getItem("token");

            const response = await axios.get("/api/syllabus", {
                params: {
                    danceStyle: danceStyle,
                    examYear: examYear,
                },
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });
            console.log("API RESPONSE:", response.data);
            console.log("SELECTED STYLE:", danceStyle);
            console.log("SELECTED EXAM:", examYear);


            setSyllabuses(response.data.syllabuses || []);
        } catch (error) {
            console.error("Fetch syllabus error:", error);
            setSyllabuses([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        setLoading(true);
        setSelectedDanceStyle(danceStyle || "All");
        fetchSyllabuses();
    }, [examYear, danceStyle]);

    const filteredSyllabuses = syllabuses.filter((item) => {
        return (
            selectedDanceStyle === "All" ||
            item.danceStyle === selectedDanceStyle
        );
    });

    const handleEdit = (item) => {
        setEditingId(item._id);

        setEditData({
            examYear: item.examYear || "",
            syllabusTitle: item.syllabusTitle || "",
            danceStyle: item.danceStyle || "",
            syllabusType: item.syllabusType || "",
            externalUrl: item.externalUrl || "",
        });

        setSelectedFile(null);
    };

    const handleDelete = async (id) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this syllabus?"
        );

        if (!confirmed) return;

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/syllabus/${id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                alert(data.message || "Unable to delete syllabus");
                return;
            }

            alert("Syllabus deleted successfully");
            fetchSyllabuses();
        } catch (error) {
            alert("Server connection failed");
        }
    };

    const handleUpdate = async () => {
        if (
            !editData.examYear ||
            !editData.syllabusTitle.trim() ||
            !editData.danceStyle ||
            !editData.syllabusType
        ) {
            alert("Please fill all required fields");
            return;
        }

        if (
            editData.syllabusType === "External URL/Video Link" &&
            !editData.externalUrl.trim()
        ) {
            alert("Please enter an external URL");
            return;
        }

        if (
            editData.syllabusType === "Upload File" &&
            !selectedFile
        ) {
            const currentSyllabus = syllabuses.find(
                (item) => item._id === editingId
            );

            if (!currentSyllabus?.filePath) {
                alert("Please select a syllabus file");
                return;
            }
        }

        try {
            const token = localStorage.getItem("token");
            const submissionData = new FormData();

            submissionData.append("examYear", editData.examYear);
            submissionData.append("syllabusTitle", editData.syllabusTitle);
            submissionData.append("danceStyle", editData.danceStyle);
            submissionData.append("syllabusType", editData.syllabusType);
            submissionData.append("externalUrl", editData.externalUrl || "");

            if (selectedFile) {
                submissionData.append("file", selectedFile);
            }

            const response = await fetch(
                `${API}/syllabus/${editingId}`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    body: submissionData,
                }
            );

            const data = await response.json();

            if (!response.ok) {
                alert(data.message || "Failed to update syllabus");
                return;
            }

            alert("Syllabus updated successfully");

            setEditingId(null);
            setSelectedFile(null);
            setEditData({});

            fetchSyllabuses();
        } catch (error) {
            console.error("Update syllabus error:", error);
            alert("Server connection failed");
        }
    };

    const closeViewModal = () => {
        setViewingItem(null);
    };

    const getFileUrl = (filePath) => {
        if (!filePath) return "";

        return `${import.meta.env.BACKEND_API_URL}/${filePath
            .replace(/\\/g, "/")
            .replace(/^\/+/, "")}`;
    };

    return (
        <div className="syllabus-list-page">
            <div className="syllabus-list-header">
                <h2>{examYear} Syllabus</h2>
                <p>Available syllabus details</p>
            </div>

            <div className="syllabus-toolbar">
                <div className="syllabus-filter">
                    <label>Filter by Dance Style:</label>

                    <select
                        value={selectedDanceStyle}
                        onChange={(e) =>
                            setSelectedDanceStyle(e.target.value)
                        }
                    >
                        <option value="All">All</option>
                        <option value="Kathak">Kathak</option>
                        <option value="Bharatanatyam">Bharatanatyam</option>
                    </select>
                </div>

                <button
                    className="upload-syllabus-btn"
                    onClick={onAddSyllabus}
                >
                    Upload New Syllabus
                </button>
            </div>

            {loading ? (
                <p>Loading syllabus...</p>
            ) : syllabuses.length === 0 ? (
                <div className="syllabus-empty">
                    <h3>No Syllabus Found</h3>
                    <p>No syllabus has been added for this exam year.</p>
                </div>
            ) : filteredSyllabuses.length === 0 ? (
                <div className="syllabus-empty">
                    <h3>No Matching Syllabus</h3>
                    <p>No syllabus found for this dance style.</p>
                </div>
            ) : (
                <div className="syllabus-table-wrapper">
                    <table className="syllabus-table">
                        <thead>
                            <tr>
                                <th>Exam Year</th>
                                <th>Syllabus Title</th>
                                <th>Dance Style</th>
                                <th>More Info</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredSyllabuses.map((item) => (
                                <tr key={item._id}>
                                    <td>{item.examYear}</td>
                                    <td>{item.syllabusTitle}</td>
                                    <td>{item.danceStyle}</td>

                                    <td>
                                        {item.syllabusType === "Upload File" ? (
                                            <a
                                                href={getFileUrl(item.filePath)}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                View / Download
                                            </a>
                                        ) : (
                                            <a
                                                href={item.externalUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                Open Link
                                            </a>
                                        )}
                                    </td>

                                    <td>
                                        <div className="syllabus-action-buttons">
                                            <button
                                                type="button"
                                                onClick={() => setViewingItem(item)}
                                            >
                                                View
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleEdit(item)}
                                            >
                                                Edit
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => handleDelete(item._id)}
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {editingId && (
                <div className="syllabus-modal-overlay">
                    <div className="syllabus-modal">
                        <h2>Edit Syllabus</h2>

                        <label>Exam Year</label>
                        <select
                            value={editData.examYear}
                            onChange={(e) =>
                                setEditData({
                                    ...editData,
                                    examYear: e.target.value,
                                })
                            }
                        >
                            <option value="">Select Exam Year</option>
                            <option value="Prarambhik">Prarambhik</option>
                            <option value="Praveshika Pratham">Praveshika Pratham</option>
                            <option value="Praveshika Purna">Praveshika Purna</option>
                            <option value="Madhyama Pratham">Madhyama Pratham</option>
                            <option value="Madhyama Purna">Madhyama Purna</option>
                            <option value="Visharad Pratham">Visharad Pratham</option>
                            <option value="Visharad Purna">Visharad Purna</option>
                        </select>

                        <label>Syllabus Title</label>
                        <input
                            type="text"
                            value={editData.syllabusTitle}
                            onChange={(e) =>
                                setEditData({
                                    ...editData,
                                    syllabusTitle: e.target.value,
                                })
                            }
                        />

                        <label>Dance Style</label>
                        <select
                            value={editData.danceStyle}
                            onChange={(e) =>
                                setEditData({
                                    ...editData,
                                    danceStyle: e.target.value,
                                })
                            }
                        >
                            <option value="Kathak">Kathak</option>
                            <option value="Bharatanatyam">Bharatanatyam</option>
                        </select>

                        <label>Syllabus Type</label>
                        <select
                            value={editData.syllabusType}
                            onChange={(e) =>
                                setEditData({
                                    ...editData,
                                    syllabusType: e.target.value,
                                    externalUrl: "",
                                })
                            }
                        >
                            <option value="Upload File">Upload File</option>
                            <option value="External URL/Video Link">
                                External URL/Video Link
                            </option>
                        </select>

                        {editData.syllabusType === "Upload File" ? (
                            <>
                                <label>Select File</label>
                                <input
                                    type="file"
                                    accept=".pdf,.doc,.docx"
                                    onChange={(e) =>
                                        setSelectedFile(e.target.files[0])
                                    }
                                />
                            </>
                        ) : (
                            <>
                                <label>External URL</label>
                                <input
                                    type="url"
                                    value={editData.externalUrl}
                                    onChange={(e) =>
                                        setEditData({
                                            ...editData,
                                            externalUrl: e.target.value,
                                        })
                                    }
                                />
                            </>
                        )}

                        <div className="syllabus-modal-actions">
                            <button onClick={handleUpdate}>
                                Save Changes
                            </button>

                            <button
                                onClick={() => {
                                    setEditingId(null);
                                    setSelectedFile(null);
                                    setEditData({});
                                }}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {viewingItem && (
                <div className="syllabus-modal-overlay">
                    <div className="syllabus-modal syllabus-view-modal">



                        <div className="syllabus-modal-header">
                            <h2>Syllabus Details</h2>


                        </div>


                        <p>
                            <strong>Exam Year:</strong> {viewingItem.examYear}
                        </p>

                        <p>
                            <strong>Syllabus Title:</strong> {viewingItem.syllabusTitle}
                        </p>

                        <p>
                            <strong>Dance Style:</strong> {viewingItem.danceStyle}
                        </p>

                        <p>
                            <strong>Syllabus Type:</strong> {viewingItem.syllabusType}
                        </p>

                        {viewingItem.syllabusType === "Upload File" ? (
                            <div className="syllabus-file-preview">
                                {viewingItem.filePath && viewingItem.filePath.toLowerCase().endsWith(".pdf") ? (
                                    <iframe
                                        src={getFileUrl(viewingItem.filePath)}
                                        title="Syllabus File Preview"
                                        width="100%"
                                        height="450px"
                                    />
                                ) : (
                                    <p>
                                        Preview is not available for this file type.
                                    </p>
                                )}

                                {viewingItem.filePath && (
                                    <a
                                        href={getFileUrl(viewingItem.filePath)}
                                        download
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        Download File
                                    </a>
                                )}
                            </div>
                        ) : (
                            <a
                                href={viewingItem.externalUrl}
                                target="_blank"
                                rel="noreferrer"
                            >
                                Open External Link
                            </a>
                        )}

                        <button onClick={closeViewModal}>
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SyllabusList;
