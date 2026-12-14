
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Applications.css";
import axios from "axios";

const API_URL = "/api/admin";

export default function Applications() {

    const navigate = useNavigate();

    const [applications, setApplications] = useState([]);
    const [selectedApplication, setSelectedApplication] = useState(null);
    const [remarks, setRemarks] = useState("");
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState("");

    // FILTER STATES
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [danceStyleFilter, setDanceStyleFilter] = useState("All");

    const token = localStorage.getItem("token");

    async function fetchApplications() {
        try {
            setLoading(true);
            setError("");

            const response = await fetch(`${API_URL}/applications`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Applications are not loaded.");
            }

            setApplications(data.applications || []);
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchApplications();
    }, []);

    // FILTER APPLICATIONS
    const filteredApplications = applications.filter((application) => {
        const studentName = (application.fullName || "").toLowerCase();
        const studentEmail = (application.email || "").toLowerCase();
        const searchValue = search.trim().toLowerCase();

        const applicationStatus = application.applicationStatus || "Pending";
        const danceStyle = application.danceStyle || "";

        const matchesSearch =
            studentName.includes(searchValue) ||
            studentEmail.includes(searchValue);

        const matchesStatus =
            statusFilter === "All" ||
            applicationStatus === statusFilter;

        const matchesDanceStyle =
            danceStyleFilter === "All" ||
            danceStyle === danceStyleFilter;

        return matchesSearch && matchesStatus && matchesDanceStyle;
    });

    async function viewApplication(id) {
        try {
            setError("");

            const response = await fetch(`${API_URL}/applications/${id}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Application details are not available.");
            }

            setSelectedApplication(data.application);
            setRemarks(data.application.reviewRemarks || "");
        } catch (err) {
            setError(err.message);
        }
    }

    async function reviewApplication(status) {
        if (!selectedApplication) return;

        // Require a rejection reason
        if (status === "Rejected" && !remarks.trim()) {
            alert("Please add your remark before rejecting the application.");
            return;
        }

        const confirmMessage =
            status === "Approved"
                ? "Are you sure you want to approve this application?"
                : "Are you sure you want to reject this application?";

        if (!window.confirm(confirmMessage)) return;

        try {
            setActionLoading(true);
            setError("");

            const response = await fetch(
                `${API_URL}/applications/${selectedApplication._id}/review`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        status,
                        remarks: remarks.trim(),
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Application update failed.");
            }

            alert(data.message);
            setSelectedApplication(null);
            setRemarks("");
            await fetchApplications();

        } catch (err) {
            setError(err.message);
        } finally {
            setActionLoading(false);
        }
    }


    async function openDocument(applicationId, documentType) {
        try {
            const response = await fetch(
                `${API_URL}/applications/${applicationId}/documents/${documentType}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.message || "Document is not available.");
            }

            const blob = await response.blob();
            const fileUrl = URL.createObjectURL(blob);

            window.open(fileUrl, "_blank", "noopener,noreferrer");

            setTimeout(() => URL.revokeObjectURL(fileUrl), 60000);
        } catch (err) {
            setError(err.message);
        }
    }

    function formatDate(date) {
        if (!date) return "—";

        return new Date(date).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    }

    const deleteApplication = async (id) => {
        const confirmDelete = window.confirm(
            "Are you sure you want to delete this application? This will also delete the linked student login and batch enrollment."
        );

        if (!confirmDelete) return;

        try {
            const token = localStorage.getItem("token");

            await axios.delete(`${API_URL}/applications/${id}`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            alert("Application deleted successfully!");

            setApplications((prev) =>
                prev.filter((app) => app._id !== id)
            );

            setSelectedApplication(null);
        } catch (error) {
            console.error("Delete error:", error);
            alert(
                error.response?.data?.message || "Failed to delete application"
            );
        }
    };

    return (
        <div className="applications-page">


            <div className="applications-heading">
                <div>
                    <h2>Student Applications</h2>
                    <p>Manage and review student applications.</p>
                </div>

                <button
                    className="add-student-application-btn"
                    onClick={() =>
                        navigate("/application-form", {
                            state: { from: "/admin-dashboard" }
                        })
                    }
                >
                    + Add Student Application
                </button>
            </div>

            {/* THREE FILTERS */}
            <div className="applications-filters">

                {/* SEARCH */}
                <div className="application-filter-search">
                    <span className="search-icon">⌕</span>

                    <input
                        type="text"
                        placeholder="Search by student name or email..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                {/* STATUS FILTER */}
                <div className="application-filter-select">
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="All">All Statuses</option>
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Rejected">Rejected</option>
                    </select>
                </div>

                {/* DANCE STYLE FILTER */}
                <div className="application-filter-select">
                    <select
                        value={danceStyleFilter}
                        onChange={(e) => setDanceStyleFilter(e.target.value)}
                    >
                        <option value="All">All Dance Styles</option>
                        <option value="Kathak">Kathak</option>
                        <option value="Bharatanatyam">Bharatanatyam</option>
                        <option value="Odissi">Odissi</option>
                    </select>
                </div>

            </div>

            {error && (
                <div className="applications-error">{error}</div>
            )}

            {loading ? (
                <div className="applications-message">
                    Loading applications...
                </div>
            ) : filteredApplications.length === 0 ? (
                <div className="applications-message">
                    <span>📋</span>
                    <h3>No Applications Found</h3>
                    <p>
                        No applications match your search or selected filters.
                    </p>
                </div>
            ) : (
                <>
                    <div className="applications-results-count">
                        Showing {filteredApplications.length} of {applications.length} applications
                    </div>

                    <div className="applications-table-wrapper">
                        <table className="applications-table">
                            <thead>
                                <tr>
                                    <th>Student Name</th>
                                    <th>Email</th>
                                    <th>Dance Style</th>
                                    <th>Batch</th>
                                    <th>Date</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredApplications.map((application) => (
                                    <tr key={application._id}>
                                        <td>{application.fullName || "—"}</td>
                                        <td>{application.email || "—"}</td>
                                        <td>{application.danceStyle || "—"}</td>
                                        <td>{application.batchName || "—"}</td>
                                        <td>
                                            {formatDate(
                                                application.createdAt ||
                                                application.created_at
                                            )}
                                        </td>

                                        <td>
                                            <span
                                                className={`application-status ${(
                                                    application.applicationStatus || "Pending"
                                                ).toLowerCase()}`}
                                            >
                                                {application.applicationStatus || "Pending"}
                                            </span>
                                        </td>

                                        <td>
                                            <div className="application-action-buttons">
                                                <button
                                                    className="application-view-button"
                                                    onClick={() => viewApplication(application._id)}
                                                >
                                                    View
                                                </button>

                                                <button
                                                    className="application-edit-button"
                                                    onClick={() => navigate("/application-form", {
                                                        state: {
                                                            from: "/admin-dashboard",
                                                            applicationId: application._id,
                                                            editMode: true
                                                        }
                                                    })}
                                                >
                                                    Edit
                                                </button>

                                                <button
                                                    className="application-delete-button"
                                                    onClick={() => deleteApplication(application._id)}>

                                                    Delete
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {/* APPLICATION DETAILS MODAL */}
            {selectedApplication && (
                <div className="application-modal-backdrop">
                    <div className="application-modal">

                        <div className="application-modal-header">
                            <div>
                                <h2>Application Details</h2>
                                <p>{selectedApplication.fullName}</p>
                            </div>

                            <button
                                className="application-modal-close"
                                onClick={() => setSelectedApplication(null)}
                            >
                                ✕
                            </button>
                        </div>

                        <div className="application-details-grid">
                            <p><strong>Full Name:</strong> {selectedApplication.fullName || "—"}</p>
                            <p><strong>Date of Birth:</strong> {formatDate(selectedApplication.dob)}</p>
                            <p><strong>Email:</strong> {selectedApplication.email || "—"}</p>
                            <p><strong>Phone:</strong> {selectedApplication.phone || "—"}</p>
                            <p><strong>Father's Name:</strong> {selectedApplication.fatherName || "—"}</p>
                            <p><strong>Mother's Name:</strong> {selectedApplication.motherName || "—"}</p>
                            <p><strong>Marital Status:</strong> {selectedApplication.maritalStatus || "—"}</p>
                            <p><strong>Program:</strong> {selectedApplication.program || "—"}</p>
                            <p><strong>Dance Style:</strong> {selectedApplication.danceStyle || "—"}</p>
                            <p><strong>Batch:</strong> {selectedApplication.batchName || "—"}</p>
                            <p><strong>Branch:</strong> {selectedApplication.branch || "—"}</p>
                            <p><strong>Exam Year:</strong> {selectedApplication.examYear || "—"}</p>

                            <p className="application-detail-full">
                                <strong>Permanent Address:</strong>{" "}
                                {selectedApplication.permanentAddress || "—"}
                            </p>

                            <p className="application-detail-full">
                                <strong>Current Address:</strong>{" "}
                                {selectedApplication.currentAddress || "—"}
                            </p>

                            <p className="application-detail-full">
                                <strong>Description:</strong>{" "}
                                {selectedApplication.description || "—"}
                            </p>
                        </div>

                        <div className="application-documents">
                            <h3>Uploaded Documents</h3>

                            <button onClick={() => openDocument(selectedApplication._id, "photo")}>
                                View Photo
                            </button>

                            <button onClick={() => openDocument(selectedApplication._id, "birthCertificate")}>
                                View Birth Certificate
                            </button>

                            {selectedApplication.maritalStatus === "Married" && (
                                <button onClick={() => openDocument(selectedApplication._id, "marriageCertificate")}>
                                    View Marriage Certificate
                                </button>
                            )}
                        </div>

                        <div className="application-review">
                            <label htmlFor="application-remarks">Admin Remarks</label>

                            <textarea
                                id="application-remarks"
                                value={remarks}
                                onChange={(e) => setRemarks(e.target.value)}
                                maxLength={2000}
                                placeholder={selectedApplication.applicationStatus === "Pending"
                                    ? "Enter admin remarks. Required for rejection."
                                    : "Admin remarks"}
                                disabled={selectedApplication.applicationStatus !== "Pending"}
                            />
                        </div>

                        {selectedApplication.applicationStatus === "Pending" ? (
                            <div className="application-review-actions">
                                <button
                                    className="application-reject-button"
                                    onClick={() => reviewApplication("Rejected")}
                                    disabled={actionLoading}
                                >
                                    {actionLoading ? "Please wait..." : "Reject"}
                                </button>

                                <button
                                    className="application-approve-button"
                                    onClick={() => reviewApplication("Approved")}
                                    disabled={actionLoading}
                                >
                                    {actionLoading ? "Please wait..." : "Approve"}
                                </button>
                            </div>
                        ) : (
                            <p className="application-already-reviewed">
                                This application is already {selectedApplication.applicationStatus}.
                            </p>
                        )}

                    </div>
                </div>
            )}
        </div>
    );
}
