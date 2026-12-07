
import { useEffect, useState } from "react";
import "./ResourcesList.css";

const examYears = [
    "Prarambhik",
    "Praveshika Pratham",
    "Praveshika Purna",
    "Madhyama Pratham",
    "Madhyama Purna",
    "Visharad Pratham",
    "Visharad Purna",
];

const ResourcesList = ({ examYear, danceStyle, onAddResources }) => {
    const [resources, setResources] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [viewingItem, setViewingItem] = useState(null);
    const [selectedFile, setSelectedFile] = useState(null);
    const [selectedDanceStyle, setSelectedDanceStyle] = useState(
        danceStyle || "All"
    );

    const [editData, setEditData] = useState({
        title: "",
        examYear: "",
        danceStyle: "",
        type: "",
        externalUrl: "",
    });

    const token = localStorage.getItem("token");
    const fetchResources = async () => {
        try {
            setLoading(true);

            const response = await fetch(
                "/api/resources?" +
                new URLSearchParams({
                    danceStyle: danceStyle || "",
                    examYear: examYear || "",
                }),
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to load resources"
                );
            }

            setResources(data.resources || []);

        } catch (error) {
            console.error("Fetch Resources Error:", error);
            alert(error.message);
            setResources([]);
        } finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        setSelectedDanceStyle(danceStyle || "All");
        fetchResources();
    }, [examYear, danceStyle]);

    const filteredResources = resources.filter(
        (item) =>
            selectedDanceStyle === "All" ||
            item.danceStyle === selectedDanceStyle
    );

    const getFileUrl = (filePath) => {
        if (!filePath) return "";

        const cleanPath = filePath
            .replace(/\\/g, "/")
            .replace(/^\/+/, "");

        return `${import.meta.env.BACKEND_API_URL}/${cleanPath}`;
    };

    const handleEdit = (item) => {
        setEditingId(item._id);

        setEditData({
            title: item.title || "",
            examYear: item.examYear || examYear,
            danceStyle: item.danceStyle || "",
            type: item.type || "",
            externalUrl: item.externalUrl || "",
        });

        setSelectedFile(null);
    };

    const handleUpdate = async (event) => {
        event.preventDefault();

        try {
            const formData = new FormData();

            formData.append("title", editData.title);
            formData.append("examYear", editData.examYear);
            formData.append("danceStyle", editData.danceStyle);
            formData.append("type", editData.type);
            formData.append("externalUrl", editData.externalUrl);

            if (selectedFile) {
                formData.append("file", selectedFile);
            }

            const response = await fetch(
                `${import.meta.env.BACKEND_API_URL}/api/resources/${editingId}`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                    body: formData,
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to update resource");
            }

            alert("Resource updated successfully!");

            setEditingId(null);
            setSelectedFile(null);
            fetchResources();
        } catch (error) {
            alert(error.message);
        }
    };

    const handleDelete = async (id) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this resource?"
        );

        if (!confirmed) return;

        try {
            const response = await fetch(
                `${import.meta.env.BACKEND_API_URL}/resources/${id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Failed to delete resource");
            }

            alert("Resource deleted successfully!");
            fetchResources();
        } catch (error) {
            alert(error.message);
        }
    };

    return (
        <div className="resources-list-page">
            <div className="resources-list-header">
                <h2>{examYear} Resources</h2>
                <p>Available resource details</p>
            </div>

            <div className="resources-toolbar">
                <div className="resources-filter">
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
                    className="upload-resource-btn"
                    onClick={onAddResources}
                >
                    Upload New Resources
                </button>
            </div>

            {loading ? (
                <p>Loading resources...</p>
            ) : resources.length === 0 ? (
                <div className="resources-empty">
                    <h3>No Resources Found</h3>
                    <p>No resources have been added for this exam year.</p>
                </div>
            ) : filteredResources.length === 0 ? (
                <div className="resources-empty">
                    <h3>No Matching Resources</h3>
                    <p>No resources found for this dance style.</p>
                </div>
            ) : (
                <div className="resources-table-wrapper">
                    <table className="resources-table">
                        <thead>
                            <tr>
                                <th>Exam Year</th>
                                <th>Resource Title</th>
                                <th>Dance Style</th>
                                <th>More Info</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredResources.map((item) => (
                                <tr key={item._id}>
                                    <td>{item.examYear}</td>
                                    <td>{item.title}</td>
                                    <td>{item.danceStyle}</td>

                                    <td>
                                        {item.type === "Upload File" ? (
                                            item.filePath ? (
                                                <a
                                                    href={getFileUrl(item.filePath)}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    View / Download
                                                </a>
                                            ) : (
                                                <span>No File</span>
                                            )
                                        ) : (
                                            item.externalUrl ? (
                                                <a
                                                    href={item.externalUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    Open Link
                                                </a>
                                            ) : (
                                                <span>No Link</span>
                                            )
                                        )}
                                    </td>

                                    <td>
                                        <div className="resources-action-buttons">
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
                <div className="resources-modal-overlay">
                    <div className="resources-modal">
                        <h2>Edit Resource</h2>

                        <form onSubmit={handleUpdate}>
                            <label>Exam Year</label>
                            <select
                                value={editData.examYear}
                                onChange={(e) =>
                                    setEditData({
                                        ...editData,
                                        examYear: e.target.value,
                                    })
                                }
                                required
                            >
                                {examYears.map((year) => (
                                    <option key={year} value={year}>
                                        {year}
                                    </option>
                                ))}
                            </select>

                            <label>Resource Title</label>
                            <input
                                type="text"
                                value={editData.title}
                                onChange={(e) =>
                                    setEditData({
                                        ...editData,
                                        title: e.target.value,
                                    })
                                }
                                required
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
                                required
                            >
                                <option value="">Select Dance Style</option>
                                <option value="Kathak">Kathak</option>
                                <option value="Bharatanatyam">Bharatanatyam</option>
                            </select>

                            <label>Resource Type</label>
                            <select
                                value={editData.type}
                                onChange={(e) =>
                                    setEditData({
                                        ...editData,
                                        type: e.target.value,
                                        externalUrl: "",
                                    })
                                }
                                required
                            >
                                <option value="">Select Resource Type</option>
                                <option value="Upload File">Upload File</option>
                                <option value="External URL/Video Link">
                                    External URL/Video Link
                                </option>
                            </select>

                            {editData.type === "External URL/Video Link" ? (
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
                                        placeholder="https://example.com"
                                        required
                                    />
                                </>
                            ) : (
                                <>
                                    <label>Upload New File</label>
                                    <input
                                        type="file"
                                        accept=".pdf,.doc,.docx"
                                        onChange={(e) =>
                                            setSelectedFile(e.target.files[0])
                                        }
                                    />
                                    <small>
                                        Leave empty to keep the existing file.
                                        Maximum file size: 50 MB.
                                    </small>
                                </>
                            )}

                            <div className="resources-modal-actions">
                                <button type="submit">Update Resource</button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditingId(null);
                                        setSelectedFile(null);
                                    }}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {viewingItem && (
                <div className="resources-modal-overlay">
                    <div className="resources-modal resources-view-modal">
                        <h2>Resource Details</h2>

                        <p>
                            <strong>Exam Year:</strong> {viewingItem.examYear}
                        </p>

                        <p>
                            <strong>Resource Title:</strong> {viewingItem.title}
                        </p>

                        <p>
                            <strong>Dance Style:</strong> {viewingItem.danceStyle}
                        </p>

                        <p>
                            <strong>Resource Type:</strong> {viewingItem.type}
                        </p>

                        {viewingItem.type === "Upload File" ? (
                            <div className="resources-file-preview">
                                {viewingItem.filePath &&
                                    viewingItem.filePath.toLowerCase().endsWith(".pdf") ? (
                                    <iframe
                                        src={getFileUrl(viewingItem.filePath)}
                                        title="Resource Preview"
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

                        <button onClick={() => setViewingItem(null)}>
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ResourcesList;
