import { useEffect, useState } from "react";
import "./AllStudents.css";

const API = "/api";
export default function AllStudents() {
    const [batches, setBatches] = useState([]);
    const [selectedDanceStyle, setSelectedDanceStyle] = useState("");
    const [selectedBatch, setSelectedBatch] = useState(null);
    const [batchStudents, setBatchStudents] = useState([]);
    const [loadingStyles, setLoadingStyles] = useState(true);
    const [loadingBatchStudents, setLoadingBatchStudents] = useState(false);
    const [error, setError] = useState("");
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [editStudent, setEditStudent] = useState(null);
    const [savingStudent, setSavingStudent] = useState(false);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [availableBatches, setAvailableBatches] = useState([]);
    const [loadingBatches, setLoadingBatches] = useState(false);
    const [showNotificationForm, setShowNotificationForm] = useState(false);
    const [documents, setDocuments] = useState({
        photo: null,
        birthCertificate: null,
        marriageCertificate: null,
    });
    const [notificationTitle, setNotificationTitle] = useState("");
    const [notificationMessage, setNotificationMessage] = useState("");
    const [sendingNotification, setSendingNotification] = useState(false);
    const [notificationHistory, setNotificationHistory] = useState([]);
    const [loadingNotificationHistory, setLoadingNotificationHistory] = useState(false);
    async function fetchBatches() {
        try {
            setLoadingStyles(true);
            setError("");

            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/batches`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to fetch batches");
            }

            setBatches(data.batches || []);

        } catch (error) {
            setError(error.message || "Unable to load batches");
        } finally {
            setLoadingStyles(false);
        }
    }
    function handleDanceStyleClick(style) {
        setSelectedDanceStyle(style);
        setSelectedBatch(null);
        setBatchStudents([]);
    }

    async function handleBatchClick(batch) {
        try {
            setSelectedBatch(batch);
            setLoadingBatchStudents(true);
            setError("");

            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/batches/${batch._id}/students`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to fetch batch students");
            }

            setBatchStudents(data.students || []);
            await fetchNotificationHistory(batch._id);

        } catch (error) {
            setError(error.message || "Unable to load batch students");
        } finally {
            setLoadingBatchStudents(false);
        }
    }
    async function handleSendNotification(e) {
        e.preventDefault();

        if (!selectedBatch) {
            alert("Please select a batch.");
            return;
        }

        if (!notificationTitle.trim() || !notificationMessage.trim()) {
            alert("Please enter notification title and message.");
            return;
        }

        try {
            setSendingNotification(true);

            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/notifications`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        title: notificationTitle,
                        message: notificationMessage,
                        batchId: selectedBatch._id,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to send notification");
            }

            alert(
                `Notification sent successfully to ${data.recipientCount} students!`
            );

            setNotificationTitle("");
            setNotificationMessage("");

            await fetchNotificationHistory(selectedBatch._id);

        } catch (error) {
            console.error("Send notification error:", error);
            alert(error.message || "Unable to send notification");
        } finally {
            setSendingNotification(false);
        }
    }
    async function handleAdminDeleteNotification(notificationId) {
        const confirmDelete = window.confirm(
            "Are you sure? This notification will be deleted for all students."
        );

        if (!confirmDelete) return;

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/notifications/${notificationId}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Delete failed");
            }

            setNotificationHistory((previous) =>
                previous.filter((item) => item._id !== notificationId)
            );

            alert("Notification deleted successfully.");
        } catch (error) {
            alert(error.message || "Unable to delete notification");
        }
    }
    async function handleAdminClearNotificationHistory() {
        const confirmClear = window.confirm(
            "Are you sure? This will permanently delete all notification history for every batch and student."
        );

        if (!confirmClear) return;

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/notifications/history/clear-all`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Clear failed");
            }

            setNotificationHistory([]);
            alert("Notification history cleared successfully.");
        } catch (error) {
            alert(error.message || "Unable to clear history");
        }
    }
    async function fetchNotificationHistory(batchId) {
        try {
            setLoadingNotificationHistory(true);

            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/notifications/history`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to fetch notification history");
            }

            const batchHistory = (data.notifications || []).filter(
                (notification) =>
                    notification.batch?._id === batchId
            );

            setNotificationHistory(batchHistory);

        } catch (error) {
            console.error("Notification history error:", error);
            setNotificationHistory([]);
        } finally {
            setLoadingNotificationHistory(false);
        }
    }
    useEffect(() => {
        fetchBatches();
    }, []);


    const handleViewStudent = async (studentId) => {
        try {
            setLoadingDetails(true);
            setDocuments({
                photo: null,
                birthCertificate: null,
                marriageCertificate: null,
            });

            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/admin/students/${studentId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to fetch student details");
            }

            setSelectedStudent(data);
            const applicationId = data.application?._id;

            if (applicationId) {
                const documentTypes = [
                    "photo",
                    "birthCertificate",
                    "marriageCertificate",
                ];

                const documentResults = await Promise.all(
                    documentTypes.map(async (type) => {
                        try {
                            const url = await getDocumentUrl(applicationId, type);
                            return [type, url];
                        } catch {
                            return [type, null];
                        }
                    })
                );

                setDocuments(Object.fromEntries(documentResults));
            }
            console.log("Student Details:", data);
            console.log("Application ID:", data.application?._id);
        } catch (error) {
            console.error("View student error:", error);
            alert(error.message || "Unable to load student details");
        } finally {
            setLoadingDetails(false);
        }
    };

    const getDocumentUrl = async (applicationId, documentType) => {
        const token = localStorage.getItem("token");

        const response = await fetch(
            `${API}/admin/applications/${applicationId}/documents/${documentType}`,
            {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            }
        );

        if (!response.ok) {
            throw new Error("Failed to load document");
        }

        const blob = await response.blob();
        return URL.createObjectURL(blob);
    };
    const handleEditStudent = async (studentId) => {
        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/admin/students/${studentId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to fetch student");
            }

            console.log("Student ID:", data.student._id);
            console.log("Application ID:", data.application?._id);

            setEditStudent({
                ...data.application,
                _studentId: data.student._id,
            });
            fetchAvailableBatches(
                data.application.danceStyle,
                data.application.branch
            );
        } catch (error) {
            console.error("Edit student error:", error);
            alert(error.message || "Unable to load student");
        }
    };

    const fetchAvailableBatches = async (danceStyle, branch) => {
        try {
            if (!danceStyle || !branch) {
                setAvailableBatches([]);
                return;
            }

            setLoadingBatches(true);

            const token = localStorage.getItem("token");

            const params = new URLSearchParams({
                danceStyle,
                branch,
            });

            const response = await fetch(
                `${API}/batches/available?${params.toString()}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to fetch batches");
            }

            setAvailableBatches(data.batches || []);

        } catch (error) {
            console.error("Fetch batches error:", error);
            setAvailableBatches([]);
        } finally {
            setLoadingBatches(false);
        }
    };
    const handleSaveStudent = async () => {
        try {
            setSavingStudent(true);

            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Please login again.");
            }

            const applicationId = editStudent._id;

            if (!applicationId) {
                throw new Error("Application ID not found.");
            }

            const updateData = {
                fullName: editStudent.fullName,
                dob: editStudent.dob,
                email: editStudent.email,
                maritalStatus: editStudent.maritalStatus,
                phone: editStudent.phone,
                fatherName: editStudent.fatherName,
                motherName: editStudent.motherName,
                permanentAddress: editStudent.permanentAddress,
                currentAddress: editStudent.currentAddress,
                program: editStudent.program,
                batchName: editStudent.batchName,
                danceStyle: editStudent.danceStyle,
                examYear: editStudent.examYear,
                branch: editStudent.branch,
                description: editStudent.description,
                termsAccepted: true,
            };

            const response = await fetch(
                `${API}/admin/applications/${applicationId}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify(updateData),
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to update student");
            }

            alert("Student updated successfully!");

            setEditStudent(null);

            await fetchBatches();

            if (selectedBatch) {
                await handleBatchClick(selectedBatch);
            }

        } catch (error) {
            console.error("Save student error:", error);
            alert(error.message || "Unable to update student");
        } finally {
            setSavingStudent(false);
        }
    };
    const handleDeactivateStudent = async (studentId) => {
        try {
            const confirmed = window.confirm(
                "Are you sure you want to deactivate this student?"
            );

            if (!confirmed) return;

            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/admin/students/${studentId}/deactivate`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to deactivate student");
            }

            alert("Student deactivated successfully!");

            await fetchBatches();

                
            const batchesResponse = await fetch(`${API}/batches`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const batchesData = await batchesResponse.json();

            const updatedBatch = (Array.isArray(batchesData)
                ? batchesData
                : batchesData.batches || []
            ).find(
                (batch) =>
                    batch.batchName === updateData.batchName &&
                    batch.danceStyle === updateData.danceStyle &&
                    batch.branch === updateData.branch
            );

            if (updatedBatch) {
                await handleBatchClick(updatedBatch);
            }
        } catch (error) {
            console.error("Deactivate student error:", error);
            alert(error.message || "Unable to deactivate student");
        }
    };

    const handleDeleteStudent = async (studentId) => {
        const confirmed = window.confirm(
            "Are you sure you want to permanently delete this student? Their login and batch enrollment will also be deleted."
        );

        if (!confirmed) return;

        try {
            const token = localStorage.getItem("token");

            // Fetch student details to get application ID
            const response = await fetch(
                `${API}/admin/students/${studentId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to fetch student");
            }

            const applicationId = data.application?._id;

            if (!applicationId) {
                throw new Error("Application ID not found.");
            }

            const deleteResponse = await fetch(
                `${API}/admin/applications/${applicationId}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const deleteData = await deleteResponse.json();

            if (!deleteResponse.ok || !deleteData.success) {
                throw new Error(deleteData.message || "Failed to delete student");
            }

            alert("Student deleted successfully!");

            if (selectedBatch) {
                await handleBatchClick(selectedBatch);
            }

            await fetchBatches();

            setSelectedStudent(null);
            setEditStudent(null);

        } catch (error) {
            console.error("Delete student error:", error);
            alert(error.message || "Unable to delete student");
        }
    };

    const handleReactivateStudent = async (studentId) => {
        try {
            const confirmed = window.confirm(
                "Are you sure you want to reactivate this student?"
            );

            if (!confirmed) return;

            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/students/${studentId}/reactivate`,
                {
                    method: "PATCH",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to reactivate student");
            }

            alert("Student reactivated successfully!");

            await fetchBatches();

            if (selectedBatch) {
                await handleBatchClick(selectedBatch);
            }
        } catch (error) {
            console.error("Reactivate student error:", error);
            alert(error.message || "Unable to reactivate student");
        }
    };

    function getStatusClass(value) {
        return (value || "pending").toLowerCase();
    }

    return (
        <section className="all-students-page">


            {loadingStyles ? (
                <p>Loading dance styles...</p>
            ) : !selectedDanceStyle ? (
                <div className="dance-style-cards">
                    {["Kathak", "Bharatanatyam", "Odissi"].map((style) => (
                        <div
                            key={style}
                            className="dance-style-card"
                            onClick={() => handleDanceStyleClick(style)}
                        >
                            <h2>{style}</h2>

                            <p>
                                {batches.filter(
                                    (batch) => batch.danceStyle === style
                                ).length} Batches
                            </p>

                            <span>View Batches →</span>
                        </div>
                    ))}
                </div>
            ) : null}

            {/* BATCH CARDS */}
            {selectedDanceStyle && !selectedBatch && (
                <div className="batch-section">

                    <div className="batch-section-header">
                        <button
                            onClick={() => setSelectedDanceStyle("")}
                            className="back-btn"
                        >
                            ← Back to Dance Styles
                        </button>

                        <h2>{selectedDanceStyle} Batches</h2>
                    </div>

                    <div className="batch-cards">
                        {batches
                            .filter(
                                (batch) => batch.danceStyle === selectedDanceStyle
                            )
                            .map((batch) => (
                                <div
                                    key={batch._id}
                                    className="batch-card"
                                    onClick={() => handleBatchClick(batch)}
                                >
                                    <h3>{batch.batchName}</h3>

                                    <p>Branch: {batch.branch}</p>

                                    <p>
                                        Students: {batch.studentCount || 0}
                                    </p>

                                    <span>View Students →</span>
                                </div>
                            ))}

                        {batches.filter(
                            (batch) => batch.danceStyle === selectedDanceStyle
                        ).length === 0 && (
                                <p>No batches available for this dance style.</p>
                            )}
                    </div>
                </div>
            )}

            {/* SELECTED BATCH STUDENTS */}
            {selectedBatch && (
                <div className="batch-students-section">

                    <button
                        className="back-btn"
                        onClick={() => {
                            setSelectedBatch(null);
                            setBatchStudents([]);
                            setNotificationHistory([]);
                        }}
                    >
                        ← Back to Batches
                    </button>

                    <div className="students-table-heading">
                        <h2>{selectedBatch.batchName}</h2>
                        <span>{batchStudents.length} Students</span>
                    </div>


                    {/*=================== BATCH NOTIFICATION SECTION====================== */}

                    <div className="batch-notification-section">

                        <div className="notification-action-header">
                            <div>
                                <h3>Batch Notifications</h3>
                                <p>Send important updates to students in this batch.</p>
                            </div>

                            <button
                                type="button"
                                className="open-notification-btn"
                                onClick={() =>
                                    setShowNotificationForm(!showNotificationForm)
                                }
                            >
                                {showNotificationForm ? "✕ Close Form" : "✉ Send Notification"}
                            </button>
                        </div>

                        {showNotificationForm && (
                            <div className="notification-form-container">

                                <h3>Send Notification</h3>

                                <form onSubmit={handleSendNotification}>

                                    <label>Notification Title</label>

                                    <input
                                        type="text"
                                        placeholder="Enter notification title"
                                        value={notificationTitle}
                                        onChange={(e) => setNotificationTitle(e.target.value)}
                                        maxLength={100}
                                        required
                                    />

                                    <label>Notification Message</label>

                                    <textarea
                                        placeholder="Write your notification message..."
                                        value={notificationMessage}
                                        onChange={(e) => setNotificationMessage(e.target.value)}
                                        maxLength={2000}
                                        rows={4}
                                        required
                                    />

                                    <div className="notification-form-actions">

                                        <button
                                            type="button"
                                            className="cancel-notification-btn"
                                            onClick={() => setShowNotificationForm(false)}
                                        >
                                            Cancel
                                        </button>

                                        <button
                                            type="submit"
                                            className="send-notification-btn"
                                            disabled={sendingNotification}
                                        >
                                            {sendingNotification ? "Sending..." : "Send Notification"}
                                        </button>

                                    </div>

                                </form>

                                <p className="notification-note">
                                    Only Active and Approved students will receive this notification.
                                </p>

                            </div>
                        )}

                        {/* NOTIFICATION HISTORY */}

                        <div className="notification-history">
                            <div className="notification-history-header">
                                <h3>Notification History</h3>

                                <button
                                    type="button"
                                    className="clear-admin-history-btn"
                                    onClick={handleAdminClearNotificationHistory}
                                    disabled={notificationHistory.length === 0}
                                >
                                    Clear History
                                </button>
                            </div>



                            {loadingNotificationHistory ? (
                                <p>Loading notification history...</p>
                            ) : notificationHistory.length === 0 ? (
                                <p>No notifications sent to this batch yet.</p>
                            ) : (
                                notificationHistory.map((notification) => (
                                    <div
                                        className="notification-history-card"
                                        key={notification._id}
                                    >
                                        <div className="admin-notification-title-row">
                                            <h4>{notification.title}</h4>

                                            <button
                                                type="button"
                                                className="delete-admin-notification-btn"
                                                onClick={() =>
                                                    handleAdminDeleteNotification(notification._id)
                                                }
                                            >
                                                Clear
                                            </button>
                                        </div>
                                        <p>{notification.message}</p>

                                        <div className="notification-history-info">
                                            <span>
                                                Sent: {new Date(notification.sentAt).toLocaleString()}
                                            </span>

                                            <span>
                                                Recipients: {notification.recipients?.length || 0}
                                            </span>

                                            <span>
                                                Status: {notification.deliveryStatus}
                                            </span>
                                        </div>
                                    </div>
                                ))
                            )}

                        </div>

                    </div>
                    {loadingBatchStudents ? (
                        <p>Loading students...</p>
                    ) : batchStudents.length === 0 ? (
                        <p>No students enrolled in this batch.</p>
                    ) : (
                        <div className="students-table-wrapper">
                            <table className="students-table">
                                <thead>
                                    <tr>
                                        <th>Student Name</th>
                                        <th>Email</th>
                                        <th>Phone</th>
                                        <th>Status</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {batchStudents.map((student) => (
                                        <tr key={student.studentId}>
                                            <td>{student.name}</td>
                                            <td>{student.email}</td>
                                            <td>{student.phone}</td>
                                            <td>
                                                <span
                                                    className={`student-status-badge ${getStatusClass(
                                                        student.studentStatus
                                                    )}`}
                                                >
                                                    {student.studentStatus}
                                                </span>
                                            </td>
                                            <td>
                                                <button
                                                    className="action-btn view-btn"
                                                    onClick={() =>
                                                        handleViewStudent(student.studentId)
                                                    }
                                                >
                                                    View
                                                </button>

                                                <button
                                                    className="action-btn edit-btn"
                                                    onClick={() =>
                                                        handleEditStudent(student.studentId)
                                                    }
                                                >
                                                    Edit
                                                </button>
                                                {student.studentStatus === "Inactive" ? (
                                                    <button
                                                        className="reactivate-btn"
                                                        onClick={() =>
                                                            handleReactivateStudent(student.studentId)
                                                        }
                                                    >
                                                        Reactivate
                                                    </button>
                                                ) : (
                                                    <button
                                                        className="delete-btn"
                                                        onClick={() =>
                                                            handleDeactivateStudent(student.studentId)
                                                        }
                                                    >
                                                        Deactivate
                                                    </button>
                                                )}
                                                <button
                                                    className="delete-btn"
                                                    onClick={() => handleDeleteStudent(student.studentId)}
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}


            {error && (
                <div className="students-error">
                    {error}
                    <button onClick={fetchBatches}>Retry</button>
                </div>
            )}


            {loadingDetails && (
                <div className="student-modal-overlay">
                    <div className="student-modal">
                        <p>Loading student details...</p>
                    </div>
                </div>
            )}

            {selectedStudent && (
                <div
                    className="student-modal-overlay"
                    onClick={() => setSelectedStudent(null)}
                >
                    <div
                        className="student-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="student-modal-header">
                            <h2>Student Details</h2>

                            <button
                                className="modal-close-btn"
                                onClick={() => setSelectedStudent(null)}
                            >
                                ×
                            </button>
                        </div>

                        <div className="student-modal-body">


                            <h3>Student Documents</h3>

                            {documents.photo ? (
                                <div className="document-preview">
                                    <p><strong>Student Photo</strong></p>
                                    <img
                                        src={documents.photo}
                                        alt="Student"
                                        className="student-photo-preview"
                                    />
                                </div>
                            ) : (
                                <p>Photo not available</p>
                            )}

                            <div className="document-links">
                                {documents.birthCertificate && (
                                    <a
                                        href={documents.birthCertificate}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        View Birth Certificate
                                    </a>
                                )}

                                {documents.marriageCertificate && (
                                    <a
                                        href={documents.marriageCertificate}
                                        target="_blank"
                                        rel="noreferrer"
                                    >
                                        View Marriage Certificate
                                    </a>
                                )}
                            </div>

                            <h3>Personal Details</h3>

                            {/* Your existing Personal Details JSX continues here */}


                            <h3>Personal Details</h3>

                            <p><strong>Name:</strong> {selectedStudent.student.name || "N/A"}</p>
                            <p><strong>Email:</strong> {selectedStudent.student.email || "N/A"}</p>
                            <p><strong>Phone:</strong> {selectedStudent.application?.phone || "N/A"}</p>
                            <p><strong>Date of Birth:</strong> {selectedStudent.application?.dob ? new Date(selectedStudent.application.dob).toLocaleDateString() : "N/A"}</p>
                            <p><strong>Father Name:</strong> {selectedStudent.application?.fatherName || "N/A"}</p>
                            <p><strong>Mother Name:</strong> {selectedStudent.application?.motherName || "N/A"}</p>

                            <h3>Dance Details</h3>

                            <p><strong>Program:</strong> {selectedStudent.application?.program || "N/A"}</p>
                            <p><strong>Dance Style:</strong> {selectedStudent.application?.danceStyle || "N/A"}</p>
                            <p><strong>Batch:</strong> {selectedStudent.application?.batchName || "N/A"}</p>
                            <p><strong>Branch:</strong> {selectedStudent.application?.branch || "N/A"}</p>

                            <h3>Account Status</h3>

                            <p><strong>Status:</strong> {selectedStudent.student.status || "N/A"}</p>
                            <p><strong>Application Status:</strong> {selectedStudent.student.application_status || "N/A"}</p>
                        </div>

                    </div>
                </div>
            )}
            {editStudent && (
                <div className="student-modal-overlay">
                    <div
                        className="student-modal edit-student-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="student-modal-header">
                            <h2>Edit Student</h2>

                            <button
                                className="modal-close-btn"
                                onClick={() => setEditStudent(null)}
                            >
                                ×
                            </button>
                        </div>

                        <div className="student-modal-body">
                            <h3>Personal Details</h3>

                            <label>Full Name</label>
                            <input
                                value={editStudent.fullName || ""}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        fullName: e.target.value,
                                    })

                                }
                            />

                            <label>Date of Birth</label>
                            <input
                                type="date"
                                value={editStudent.dob ? new Date(editStudent.dob).toISOString().split("T")[0] : ""}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        dob: e.target.value,
                                    })
                                }
                            />

                            <label>Email</label>
                            <input
                                type="email"
                                value={editStudent.email || ""}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        email: e.target.value,
                                    })
                                }
                            />

                            <label>Phone</label>
                            <input
                                value={editStudent.phone || ""}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        phone: e.target.value,
                                    })
                                }
                            />

                            <label>Marital Status</label>
                            <select
                                value={editStudent.maritalStatus || "Single"}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        maritalStatus: e.target.value,
                                    })
                                }
                            >
                                <option value="Single">Single</option>
                                <option value="Married">Married</option>
                            </select>

                            <label>Father Name</label>
                            <input
                                value={editStudent.fatherName || ""}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        fatherName: e.target.value,
                                    })
                                }
                            />

                            <label>Mother Name</label>
                            <input
                                value={editStudent.motherName || ""}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        motherName: e.target.value,
                                    })
                                }
                            />

                            <h3>Address Details</h3>

                            <label>Permanent Address</label>
                            <textarea
                                value={editStudent.permanentAddress || ""}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        permanentAddress: e.target.value,
                                    })
                                }
                            />

                            <label>Current Address</label>
                            <textarea
                                value={editStudent.currentAddress || ""}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        currentAddress: e.target.value,
                                    })
                                }
                            />

                            <h3>Dance Details</h3>

                            <label>Program</label>
                            <select
                                value={editStudent.program || "Kathak"}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        program: e.target.value,
                                    })
                                }
                            >
                                <option value="Kathak">Kathak</option>
                                <option value="Bharatanatyam">Bharatanatyam</option>
                                <option value="Odissi">Odissi</option>
                            </select>

                            <label>Dance Style</label>
                            <select
                                value={editStudent.danceStyle || ""}
                                onChange={(e) => {
                                    const selectedStyle = e.target.value;

                                    setEditStudent({
                                        ...editStudent,
                                        danceStyle: selectedStyle,
                                        program: selectedStyle,
                                        batchName: "",
                                    });

                                    fetchAvailableBatches(
                                        selectedStyle,
                                        editStudent.branch
                                    );
                                }}
                            >
                                <option value="">Select Dance Style</option>
                                <option value="Kathak">Kathak</option>
                                <option value="Bharatanatyam">Bharatanatyam</option>
                                <option value="Odissi">Odissi</option>
                            </select>

                            <label>Batch</label>

                            <select
                                value={editStudent.batchName || ""}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        batchName: e.target.value,
                                    })
                                }
                                disabled={loadingBatches || !availableBatches.length}
                            >
                                <option value="">
                                    {loadingBatches
                                        ? "Loading batches..."
                                        : availableBatches.length === 0
                                            ? "No active batches available"
                                            : "Select Batch"}
                                </option>

                                {availableBatches.map((batch) => (
                                    <option key={batch._id} value={batch.batchName}>
                                        {batch.batchName} - {batch.branch}
                                    </option>
                                ))}
                            </select>


                            <label>Exam Year</label>
                            <select
                                value={editStudent.examYear || ""}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        examYear: e.target.value,
                                    })
                                }
                            >
                                {[
                                    "Prarambhik",
                                    "Praveshika Pratham",
                                    "Praveshika Purna",
                                    "Madhyama Pratham",
                                    "Madhyama Purna",
                                    "Visharad Pratham",
                                    "Visharad Purna",
                                ].map((year) => (
                                    <option key={year} value={year}>
                                        {year}
                                    </option>
                                ))}
                            </select>

                            <label>Branch</label>
                            <select
                                value={editStudent.branch || ""}
                                onChange={(e) => {
                                    const selectedBranch = e.target.value;

                                    setEditStudent({
                                        ...editStudent,
                                        branch: selectedBranch,
                                        batchName: "",
                                    });

                                    fetchAvailableBatches(
                                        editStudent.danceStyle,
                                        selectedBranch
                                    );
                                }}
                            >
                                <option value="">Select Branch</option>
                                <option value="Baner">Baner</option>
                                <option value="Pashan">Pashan</option>
                                <option value="Wakad">Wakad</option>
                                <option value="Other">Other</option>
                            </select>

                            <label>Description</label>
                            <textarea
                                value={editStudent.description || ""}
                                onChange={(e) =>
                                    setEditStudent({
                                        ...editStudent,
                                        description: e.target.value,
                                    })
                                }
                            />





                            <button
                                className="save-student-btn"
                                disabled={savingStudent}
                                onClick={handleSaveStudent}
                            >
                                {savingStudent ? "Saving..." : "Save Changes"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
