
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./AdminDashboard.css";

import AllStudents from "./AllStudents";
import BatchManagement from "./BatchManagement";
import BranchManagement from "./BranchManagement";
import AddSyllabus from "./AddSyllabus";
import SyllabusList from "./SyllabusList";
import AddResources from "./AddResources";
import ResourcesList from "./ResourcesList";
import AddQuestionPaper from "./AddQuestionPaper";
import QuestionPaperList from "./QuestionPaperList";
import AdminFeesManagement from "./AdminFeesManagement";

const API_URL = "/api/admin";

const adminMenus = [
    { label: "Dashboard", icon: "🏠" },
    { label: "All Students", icon: "👥" },
    { label: "Batch Management", icon: "📚" },
    { label: "Branch Management", icon: "📍" },
    { label: "Syllabus", icon: "📖" },
    { label: "Resources", icon: "📂" },
    { label: "Question Paper", icon: "📝" },
    { label: "Fees Management", icon: "💰" },
];

const moduleMenus = [
    { label: "Syllabus", icon: "📖" },
    { label: "Resources", icon: "📂" },
    { label: "Question Paper", icon: "📝" },
];

export default function AdminDashboard() {
    const navigate = useNavigate();

    const [activeMenu, setActiveMenu] = useState("Dashboard");
    const [openModule, setOpenModule] = useState("");
    const [openDanceStyle, setOpenDanceStyle] = useState({});

    const [studentFilter, setStudentFilter] = useState({
        status: "All",
        applicationStatus: "All",
    });

    const [recentApplications, setRecentApplications] = useState([]);
    const [recentLoading, setRecentLoading] = useState(true);
    const [applicationError, setApplicationError] = useState("");

    const [selectedApplication, setSelectedApplication] = useState(null);
    const [remarks, setRemarks] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    let savedUser = {};

    try {
        savedUser = JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
        savedUser = {};
    }

    const user = savedUser || {};
    const token = localStorage.getItem("token");

    // FETCH ALL PENDING APPLICATIONS
    async function fetchPendingApplications() {
        try {
            setRecentLoading(true);
            setApplicationError("");

            const response = await fetch(`${API_URL}/applications`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to fetch applications."
                );
            }

            const pendingApplications = (data.applications || [])
                .filter(
                    (application) =>
                        application.applicationStatus === "Pending"
                )
                .sort(
                    (a, b) =>
                        new Date(b.createdAt || b.created_at || 0) -
                        new Date(a.createdAt || a.created_at || 0)
                );

            setRecentApplications(pendingApplications);
        } catch (error) {
            setApplicationError(error.message);
        } finally {
            setRecentLoading(false);
        }
    }

    useEffect(() => {
        fetchPendingApplications();
    }, []);

    // LOGOUT
    function handleLogout() {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        window.location.href = "/login";
    }

    // MENU CLICK
    function handleMenuClick(label) {
        if (label === "All Students") {
            setStudentFilter({
                status: "All",
                applicationStatus: "All",
            });
        }

        setActiveMenu(label);
    }

    // ADD APPLICATION
    function handleAddApplication() {
        navigate("/application-form", {
            state: {
                from: "/admin-dashboard",
            },
        });
    }

    // VIEW APPLICATION
    async function viewApplication(id) {
        try {
            setApplicationError("");

            const response = await fetch(
                `${API_URL}/applications/${id}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Application details are not available."
                );
            }

            setSelectedApplication(data.application);
            setRemarks(data.application.reviewRemarks || "");
        } catch (error) {
            setApplicationError(error.message);
        }
    }

    // EDIT APPLICATION
    function editApplication(id) {
        navigate("/application-form", {
            state: {
                from: "/admin-dashboard",
                applicationId: id,
                editMode: true,
            },
        });
    }

    // APPROVE / REJECT APPLICATION
    async function reviewApplication(status) {
        if (!selectedApplication) return;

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
            setApplicationError("");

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
                throw new Error(
                    data.message || "Application review failed."
                );
            }

            alert(data.message || "Application updated successfully.");

            setSelectedApplication(null);
            setRemarks("");

            await fetchPendingApplications();
        } catch (error) {
            setApplicationError(error.message);
        } finally {
            setActionLoading(false);
        }
    }

    // DELETE APPLICATION
    async function deleteApplication(id) {
        const confirmDelete = window.confirm(
            "Are you sure you want to delete this pending application?"
        );

        if (!confirmDelete) return;

        try {
            setApplicationError("");

            const response = await fetch(
                `${API_URL}/applications/${id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Failed to delete application."
                );
            }

            alert(data.message || "Application deleted successfully.");

            setRecentApplications((prev) =>
                prev.filter((application) => application._id !== id)
            );

            if (selectedApplication?._id === id) {
                setSelectedApplication(null);
            }
        } catch (error) {
            setApplicationError(error.message);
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

    const examOptions = [
        "Prarambhik",
        "Praveshika Pratham",
        "Praveshika Purna",
        "Madhyama Pratham",
        "Madhyama Purna",
        "Visharad Pratham",
        "Visharad Purna",
    ];

    return (
        <div className="admin-layout">

            {/* SIDEBAR */}
            <aside className="admin-sidebar">

                <div className="admin-brand">
                    <div className="admin-logo">
                        <img src="/uks-logo.jpeg" alt="UKS Logo" />
                    </div>

                    <div>
                        <h2>UKS</h2>
                        <span>Admin Portal</span>
                    </div>
                </div>

                <p className="admin-sidebar-heading">MAIN MENU</p>

                <nav className="admin-nav">
                    {adminMenus.map((menu) => {
                        const module = moduleMenus.find(
                            (item) => item.label === menu.label
                        );

                        if (module) {
                            const isOpen = openModule === module.label;

                            return (
                                <div
                                    key={menu.label}
                                    className="admin-nav-group"
                                >
                                    <button
                                        className={`admin-nav-link ${
                                            isOpen ? "active" : ""
                                        }`}
                                        onClick={() => {
                                            setOpenModule(
                                                isOpen ? "" : module.label
                                            );
                                        }}
                                    >
                                        <span className="admin-menu-icon">
                                            {module.icon}
                                        </span>

                                        {module.label}

                                        <span className="syllabus-arrow">
                                            {isOpen ? "▲" : "▼"}
                                        </span>
                                    </button>

                                    {isOpen && (
                                        <div className="syllabus-submenu">
                                            {[
                                                "Kathak",
                                                "Bharatanatyam",
                                                "Odissi",
                                            ].map((style) => {
                                                const isStyleOpen =
                                                    openDanceStyle[
                                                        module.label
                                                    ] === style;

                                                return (
                                                    <div key={style}>
                                                        <button
                                                            className="syllabus-submenu-link"
                                                            onClick={() => {
                                                                setOpenDanceStyle(
                                                                    (prev) => ({
                                                                        ...prev,
                                                                        [module.label]:
                                                                            prev[
                                                                                module.label
                                                                            ] === style
                                                                                ? ""
                                                                                : style,
                                                                    })
                                                                );
                                                            }}
                                                        >
                                                            {style}{" "}
                                                            {isStyleOpen
                                                                ? "▴"
                                                                : "▾"}
                                                        </button>

                                                        {isStyleOpen && (
                                                            <div className="syllabus-submenu">
                                                                {examOptions.map(
                                                                    (exam) => (
                                                                        <button
                                                                            key={exam}
                                                                            className="syllabus-submenu-link"
                                                                            onClick={() => {
                                                                                setActiveMenu(
                                                                                    `${module.label} - ${style} - ${exam}`
                                                                                );
                                                                            }}
                                                                        >
                                                                            {exam}
                                                                        </button>
                                                                    )
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            );
                        }

                        return (
                            <button
                                key={menu.label}
                                className={`admin-nav-link ${
                                    activeMenu === menu.label ? "active" : ""
                                }`}
                                onClick={() =>
                                    handleMenuClick(menu.label)
                                }
                            >
                                <span className="admin-menu-icon">
                                    {menu.icon}
                                </span>
                                {menu.label}
                            </button>
                        );
                    })}
                </nav>

                <div className="admin-sidebar-bottom">
                    <button
                        className="admin-nav-link admin-logout"
                        onClick={handleLogout}
                    >
                        <span className="admin-menu-icon">↪</span>
                        Logout
                    </button>
                </div>
            </aside>

            {/* MAIN CONTENT */}
            <main className="admin-main">

                <header className="admin-topbar">
                    <div>
                        <h1>{activeMenu}</h1>
                        <p>
                            Welcome to UKS Dance Academy Admin Panel.
                        </p>
                    </div>

                    <div className="admin-brand">
                        <div className="admin-logo">
                            <img src="/uks-logo.jpeg" alt="UKS Logo" />
                        </div>

                        <div className="admin-brand-text">
                            <h2>UKS</h2>
                            <span>Admin Portal</span>
                        </div>
                    </div>
                </header>

                {/* DASHBOARD */}
                {activeMenu === "Dashboard" ? (
                    <>
                        <section className="admin-welcome-banner">
                            <div>
                                <span className="admin-eyebrow">
                                    ADMINISTRATION PANEL
                                </span>

                                <h2>
                                    Hello, {user.name || "Admin"}! 👋
                                </h2>

                                <p>
                                    Manage students, applications, batches
                                    and academy activities from one place.
                                </p>
                            </div>

                            <div className="admin-welcome-icon">
                                🎓
                            </div>
                        </section>

                        {/* PENDING APPLICATIONS */}
                        <section className="admin-content-card recent-applications-card">

                            <div className="admin-card-heading">
                                <div>
                                    <h2>Pending Applications</h2>
                                    <p>
                                        Review and manage new student applications.
                                    </p>
                                </div>

                                <button
                                    className="admin-primary-button"
                                    onClick={handleAddApplication}
                                >
                                    + Add Student Application
                                </button>
                            </div>

                            {applicationError && (
                                <div className="applications-error">
                                    {applicationError}
                                </div>
                            )}

                            {recentLoading ? (
                                <div className="applications-message">
                                    Loading pending applications...
                                </div>
                            ) : recentApplications.length === 0 ? (
                                <div className="applications-message">
                                    <span>📋</span>
                                    <h3>No Pending Applications</h3>
                                    <p>
                                        New student applications will appear here.
                                    </p>
                                </div>
                            ) : (
                                <>
                                    <div className="applications-results-count">
                                        {recentApplications.length} pending
                                        application(s)
                                    </div>

                                    <div className="applications-table-wrapper">
                                        <table className="applications-table">
                                            <thead>
                                                <tr>
                                                    <th>Student Name</th>
                                                    <th>Email</th>
                                                    <th>Dance Style</th>
                                                    <th>Batch</th>
                                                    <th>Branch</th>
                                                    <th>Date</th>
                                                    <th>Status</th>
                                                    <th>Action</th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {recentApplications.map(
                                                    (application) => (
                                                        <tr key={application._id}>
                                                            <td>
                                                                {application.fullName || "—"}
                                                            </td>

                                                            <td>
                                                                {application.email || "—"}
                                                            </td>

                                                            <td>
                                                                {application.danceStyle || "—"}
                                                            </td>

                                                            <td>
                                                                {application.batchName || "—"}
                                                            </td>

                                                            <td>
                                                                {application.branch || "—"}
                                                            </td>

                                                            <td>
                                                                {formatDate(
                                                                    application.createdAt ||
                                                                    application.created_at
                                                                )}
                                                            </td>

                                                            <td>
                                                                <span className="application-status pending">
                                                                    Pending
                                                                </span>
                                                            </td>

                                                            <td>
                                                                <div className="application-action-buttons">
                                                                    <button
                                                                        className="application-view-button"
                                                                        onClick={() =>
                                                                            viewApplication(
                                                                                application._id
                                                                            )
                                                                        }
                                                                    >
                                                                        View
                                                                    </button>

                                                                    <button
                                                                        className="application-edit-button"
                                                                        onClick={() =>
                                                                            editApplication(
                                                                                application._id
                                                                            )
                                                                        }
                                                                    >
                                                                        Edit
                                                                    </button>

                                                                    <button
                                                                        className="application-delete-button"
                                                                        onClick={() =>
                                                                            deleteApplication(
                                                                                application._id
                                                                            )
                                                                        }
                                                                    >
                                                                        Delete
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </>
                            )}
                        </section>
                    </>
                ) : activeMenu === "All Students" ? (
                    <AllStudents
                        initialStatus={studentFilter.status}
                        initialApplicationStatus={
                            studentFilter.applicationStatus
                        }
                    />
                ) : activeMenu === "Batch Management" ? (
                    <BatchManagement />
                ) : activeMenu === "Branch Management" ? (
                    <BranchManagement />
                ) : activeMenu === "Fees Management" ? (
                    <AdminFeesManagement />
                ) : activeMenu === "Syllabus - Add Syllabus" ? (
                    <AddSyllabus />
                ) : activeMenu.startsWith("Syllabus - ") ? (
                    <SyllabusList
                        danceStyle={activeMenu.split(" - ")[1]}
                        examYear={activeMenu.split(" - ")[2]}
                        onAddSyllabus={() =>
                            setActiveMenu("Syllabus - Add Syllabus")
                        }
                    />
                ) : activeMenu === "Resources - Add Resources" ? (
                    <AddResources />
                ) : activeMenu.startsWith("Resources - ") ? (
                    <ResourcesList
                        danceStyle={activeMenu.split(" - ")[1]}
                        examYear={activeMenu.split(" - ")[2]}
                        onAddResources={() =>
                            setActiveMenu("Resources - Add Resources")
                        }
                    />
                ) : activeMenu === "Question Paper - Add Question Paper" ? (
                    <AddQuestionPaper />
                ) : activeMenu.startsWith("Question Paper - ") ? (
                    <QuestionPaperList
                        danceStyle={activeMenu.split(" - ")[1]}
                        examYear={activeMenu.split(" - ")[2]}
                        onAddQuestionPaper={() =>
                            setActiveMenu("Question Paper - Add Question Paper")
                        }
                    />
                ) : (
                    <section className="admin-content-card admin-module-card">
                        <h2>{activeMenu}</h2>
                        <p>Manage {activeMenu} of UKS Dance Academy.</p>
                        <span className="admin-coming-soon">
                            Module setup pending
                        </span>
                    </section>
                )}
            </main>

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
                            <p>
                                <strong>Full Name:</strong>{" "}
                                {selectedApplication.fullName || "—"}
                            </p>

                            <p>
                                <strong>Date of Birth:</strong>{" "}
                                {formatDate(selectedApplication.dob)}
                            </p>

                            <p>
                                <strong>Email:</strong>{" "}
                                {selectedApplication.email || "—"}
                            </p>

                            <p>
                                <strong>Phone:</strong>{" "}
                                {selectedApplication.phone || "—"}
                            </p>

                            <p>
                                <strong>Father's Name:</strong>{" "}
                                {selectedApplication.fatherName || "—"}
                            </p>

                            <p>
                                <strong>Mother's Name:</strong>{" "}
                                {selectedApplication.motherName || "—"}
                            </p>

                            <p>
                                <strong>Marital Status:</strong>{" "}
                                {selectedApplication.maritalStatus || "—"}
                            </p>

                            <p>
                                <strong>Program:</strong>{" "}
                                {selectedApplication.program || "—"}
                            </p>

                            <p>
                                <strong>Dance Style:</strong>{" "}
                                {selectedApplication.danceStyle || "—"}
                            </p>

                            <p>
                                <strong>Batch:</strong>{" "}
                                {selectedApplication.batchName || "—"}
                            </p>

                            <p>
                                <strong>Branch:</strong>{" "}
                                {selectedApplication.branch || "—"}
                            </p>

                            <p>
                                <strong>Exam Year:</strong>{" "}
                                {selectedApplication.examYear || "—"}
                            </p>

                            <p>
                                <strong>Fee Type:</strong>{" "}
                                {selectedApplication.feeType || "—"}
                            </p>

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

                        <div className="application-review">
                            <label htmlFor="application-remarks">
                                Admin Remarks
                            </label>

                            <textarea
                                id="application-remarks"
                                value={remarks}
                                onChange={(e) => setRemarks(e.target.value)}
                                maxLength={2000}
                                placeholder="Enter admin remarks. Required for rejection."
                            />
                        </div>

                        <div className="application-review-actions">
                            <button
                                className="application-reject-button"
                                onClick={() =>
                                    reviewApplication("Rejected")
                                }
                                disabled={actionLoading}
                            >
                                {actionLoading ? "Please wait..." : "Reject"}
                            </button>

                            <button
                                className="application-approve-button"
                                onClick={() =>
                                    reviewApplication("Approved")
                                }
                                disabled={actionLoading}
                            >
                                {actionLoading ? "Please wait..." : "Approve"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
