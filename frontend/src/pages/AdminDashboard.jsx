
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./AdminDashboard.css";
import Applications from "./Applications";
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

const adminMenus = [
    { label: "Dashboard", icon: "🏠" },
    { label: "Applications", icon: "📋" },
    { label: "All Students", icon: "👥" },
    { label: "Batch Management", icon: "📚" },
    { label: "Branch Management", icon: "📍" },
    { label: "Syllabus", icon: "📖" },
    { label: "Resources", icon: "📂" },
    { label: "Question Paper", icon: "📝" },
    { label: "Fees Management", icon: "💰" },
];


const moduleMenus = [
    {
        label: "Syllabus",
        icon: "📖",
        addLabel: "Add Syllabus",
    },
    {
        label: "Resources",
        icon: "📂",
        addLabel: "Add Resources",
    },
    {
        label: "Question Paper",
        icon: "📝",
        addLabel: "Add Question Paper",
    },
];

export default function AdminDashboard() {
    const navigate = useNavigate();
    const [stats, setStats] = useState({
        totalStudents: 0,
        pendingApplications: 0,
        activeStudents: 0,
        rejectedApplications: 0,
    });

    const [statsLoading, setStatsLoading] = useState(true);
    const [studentFilter, setStudentFilter] = useState({
        status: "All",
        applicationStatus: "All",
    });
    const [recentApplications, setRecentApplications] = useState([]);
    const [recentLoading, setRecentLoading] = useState(true);

    useEffect(() => {
        const fetchDashboardStats = async () => {
            try {
                const token = localStorage.getItem("token");

                const API_URL = import.meta.env.BACKEND_API_URL;

                const response = await fetch(
                    `${API_URL}/api/admin/stats`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );
                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.message || "Failed to fetch statistics");
                }

                setStats(data.stats);
            } catch (error) {
                console.error("Dashboard stats error:", error);
            } finally {
                setStatsLoading(false);
            }
        };

        fetchDashboardStats();
    }, []);

    useEffect(() => {
        const fetchRecentApplications = async () => {
            try {
                const token = localStorage.getItem("token");

                const API_URL = import.meta.env.BACKEND_API_URL;

                const response = await fetch(
                    `${API_URL}/api/admin/applications`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.message || "Failed to fetch applications");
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
                    )
                    .slice(0, 5);

                setRecentApplications(pendingApplications);
            } catch (error) {
                console.error("Recent applications error:", error);
            } finally {
                setRecentLoading(false);
            }
        };

        fetchRecentApplications();
    }, []);

    const [activeMenu, setActiveMenu] = useState("Dashboard");
    const [openModule, setOpenModule] = useState("");
    const [openDanceStyle, setOpenDanceStyle] = useState({});

    let savedUser = {};

    try {
        savedUser = JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
        savedUser = {};
    }

    const user = savedUser || {};

    function handleLogout() {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        window.location.href = "/login";
    }
    function handleMenuClick(label) {
        if (label === "Add Student") {
            navigate("/application-form", {
                state: { from: "/admin-dashboard" }
            });
            return;
        }

        if (label === "All Students") {
            setStudentFilter({
                status: "All",
                applicationStatus: "All",
            });
        }

        setActiveMenu(label);
    }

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


                {/*  <div className="admin-user">
                    <div className="admin-avatar">
                        {(user.name || "A").charAt(0).toUpperCase()}
                    </div>

                    <div className="admin-user-info">
                        <strong>{user.name || "Administrator"}</strong>
                        <span>Admin Account</span>
                    </div>
                </div>*/}

                <p className="admin-sidebar-heading">MAIN MENU</p>

                <nav className="admin-nav">
                    {adminMenus.map((menu) => {
                        const module = moduleMenus.find(
                            (item) => item.label === menu.label
                        );

                        if (module) {
                            const isOpen = openModule === module.label;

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
                                <div key={menu.label} className="admin-nav-group">

                                    <button
                                        className="admin-nav-link"
                                        onClick={() => {
                                            setOpenModule(isOpen ? "" : module.label);
                                        }}
                                    >
                                        <span className="admin-menu-icon">{module.icon}</span>
                                        {module.label}
                                        <span className="syllabus-arrow">
                                            {isOpen ? "▲" : "▼"}
                                        </span>
                                    </button>


                                    {isOpen && (
                                        <div className="syllabus-submenu">

                                            {/* Dance Styles */}
                                            {["Kathak", "Bharatanatyam", "Odissi"].map((style) => {

                                                const isStyleOpen =
                                                    openDanceStyle[module.label] === style;

                                                return (
                                                    <div key={style}>

                                                        <button
                                                            className="syllabus-submenu-link"
                                                            onClick={() => {
                                                                setOpenDanceStyle(prev => ({
                                                                    ...prev,
                                                                    [module.label]:
                                                                        prev[module.label] === style
                                                                            ? ""
                                                                            : style
                                                                }));
                                                            }}
                                                        >
                                                            {style} {isStyleOpen ? "▴" : "▾"}
                                                        </button>

                                                        {isStyleOpen && (
                                                            <div className="syllabus-submenu">

                                                                {examOptions.map((exam) => (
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
                                                                ))}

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
                                className={`admin-nav-link ${activeMenu === menu.label ? "active" : ""
                                    }`}
                                onClick={() => handleMenuClick(menu.label)}
                            >
                                <span className="admin-menu-icon">{menu.icon}</span>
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
                        <p>Welcome to UKS Dance Academy Admin Panel.</p>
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


                {activeMenu === "Dashboard" ? (

                    <>
                        <section className="admin-welcome-banner">
                            <div>
                                <span className="admin-eyebrow">ADMINISTRATION PANEL</span>
                                <h2>Hello, {user.name || "Admin"}! 👋</h2>
                                <p>
                                    Manage students, applications, batches and academy activities
                                    from one place.
                                </p>
                            </div>

                            <div className="admin-welcome-icon">🎓</div>
                        </section>

                        <section className="admin-stats-grid">

                            <div
                                className="admin-stat-card"
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                    setStudentFilter({
                                        status: "All",
                                        applicationStatus: "All",
                                    });
                                    setActiveMenu("All Students");
                                }}
                            >
                                <span>👥</span>
                                <p>Total Students</p>
                                <h3>{statsLoading ? "..." : stats.totalStudents}</h3>
                            </div>

                            <div
                                className="admin-stat-card"
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                    setStudentFilter({
                                        status: "All",
                                        applicationStatus: "Pending",
                                    });
                                    setActiveMenu("All Students");
                                }}
                            >
                                <span>📋</span>
                                <p>Pending Applications</p>
                                <h3>{statsLoading ? "..." : stats.pendingApplications}</h3>
                            </div>

                            <div
                                className="admin-stat-card"
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                    setStudentFilter({
                                        status: "Active",
                                        applicationStatus: "All",
                                    });
                                    setActiveMenu("All Students");
                                }}
                            >
                                <span>✅</span>
                                <p>Active Students</p>
                                <h3>{statsLoading ? "..." : stats.activeStudents}</h3>
                            </div>

                            <div
                                className="admin-stat-card"
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                    setStudentFilter({
                                        status: "All",
                                        applicationStatus: "Rejected",
                                    });
                                    setActiveMenu("All Students");
                                }}
                            >
                                <span>❌</span>
                                <p>Rejected Applications</p>
                                <h3>{statsLoading ? "..." : stats.rejectedApplications}</h3>
                            </div>

                        </section>


                        <section className="admin-content-card recent-applications-card">
                            <div className="admin-card-heading">
                                <div>
                                    <h2>Recent Applications</h2>

                                </div>

                                <button
                                    className="admin-primary-button"
                                    onClick={() => setActiveMenu("Applications")}
                                >
                                    View All
                                </button>
                            </div>

                            {recentLoading ? (
                                <div className="applications-message">
                                    <p>Loading applications...</p>
                                </div>
                            ) : recentApplications.length === 0 ? (
                                <div className="applications-message">
                                    <span>📋</span>
                                    <h3>No Pending Applications</h3>
                                    <p>New pending applications will appear here.</p>
                                </div>
                            ) : (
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

                                            </tr>
                                        </thead>

                                        <tbody>
                                            {recentApplications.map((application) => (
                                                <tr key={application._id}>
                                                    <td>
                                                        {application.fullName || "Unknown Student"}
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
                                                        {application.createdAt || application.created_at
                                                            ? new Date(
                                                                application.createdAt ||
                                                                application.created_at
                                                            ).toLocaleDateString("en-IN")
                                                            : "—"}
                                                    </td>

                                                    <td>
                                                        <span className="application-status pending">
                                                            Pending
                                                        </span>
                                                    </td>

                                                    <td>

                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>

                    </>

                ) : activeMenu === "Applications" ? (

                    <Applications />

                ) : activeMenu === "All Students" ? (

                    <AllStudents
                        initialStatus={studentFilter.status}
                        initialApplicationStatus={studentFilter.applicationStatus}
                    />

                ) : activeMenu === "Batch Management" ? (

                    <BatchManagement />
                ) : activeMenu === "Branch Management" ? (
                    <BranchManagement />
                ) : activeMenu === "Fees Management" ? (
                    <AdminFeesManagement />

                ) : activeMenu === "Syllabus - Add Syllabus" ? (
                    <AddSyllabus />
                ) : activeMenu.startsWith("Syllabus - ") &&
                    activeMenu !== "Syllabus - Add Syllabus" ? (
                    <SyllabusList
                        danceStyle={activeMenu.split(" - ")[1]}
                        examYear={activeMenu.split(" - ")[2]}
                        onAddSyllabus={() => setActiveMenu("Syllabus - Add Syllabus")}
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
                        <div className="admin-module-icon">
                            {adminMenus.find((item) => item.label === activeMenu)?.icon}
                        </div>

                        <h2>{activeMenu}</h2>

                        <p>
                            {activeMenu === "Batch Management"
                                ? "Add, edit and delete batches with branch, teacher, fees and phone details."
                                : activeMenu === "Branch Management"
                                    ? "Manage academy branches and branch details."
                                    : `Manage ${activeMenu} of UKS Dance Academy.`}
                        </p>

                        <span className="admin-coming-soon">
                            Module setup pending
                        </span>
                    </section>

                )}

            </main>
        </div>
    );
}
