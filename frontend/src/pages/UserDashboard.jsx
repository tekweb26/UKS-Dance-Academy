
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./UserDashboard.css";
import StudentFees from "./StudentFees";
import StudentSyllabus from "./StudentSyllabus";
import StudentResources from "./StudentResources";
import StudentQuestionPapers from "./StudentQuestionPapers";

const API = `${import.meta.env.VITE_API_URL}/api`;

const studyMenus = [
  { label: "Syllabus", icon: "📚" },
  { label: "Resources", icon: "📂" },
  { label: "Question Papers", icon: "📝" },
  { label: "Fees Management", icon: "💳" },
];

export default function UserDashboard() {
  const navigate = useNavigate();
  const [activeMenu, setActiveMenu] = useState("Dashboard");
  const [showProfile, setShowProfile] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [applicationRemarks, setApplicationRemarks] = useState("");
  const [loadingApplication, setLoadingApplication] = useState(false);
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const fetchLatestUser = async () => {
      try {
        const token = localStorage.getItem("token");

        const response = await fetch(
          `${API}/auth/me`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const data = await response.json();

        if (response.ok && data.user) {
          setUser(data.user);
          localStorage.setItem("user", JSON.stringify(data.user));
        } else if (response.status === 401 || response.status === 403) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          navigate("/login", { replace: true });
        }
      } catch (error) {
        console.error("Failed to refresh user:", error);
      }
    };

    fetchLatestUser();
  }, []);

  const isApproved =
    user.status === "Active" &&
    user.application_status === "Approved";

  const fetchMyApplication = async () => {
    try {
      setLoadingApplication(true);

      const token = localStorage.getItem("token");

      const response = await fetch(`${API}/applications/my`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      console.log("MY APPLICATION API RESPONSE:", data);

      if (!response.ok) {
        console.error("Application fetch failed:", data.message);
        setApplicationRemarks("");
        return;
      }

      setApplicationRemarks(
        data.application?.reviewRemarks || ""
      );

    } catch (error) {
      console.error("Fetch application error:", error);
    } finally {
      setLoadingApplication(false);
    }
  };
  async function fetchMyNotifications() {
    try {
      setLoadingNotifications(true);

      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API}/notifications/my`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to load notifications");
      }

      setNotifications(data.notifications || []);

    } catch (error) {
      console.error("Fetch notifications error:", error);
    } finally {
      setLoadingNotifications(false);
    }
  }
  useEffect(() => {
    if (isApproved) {
      fetchMyNotifications();
    } else {
      setNotifications([]);
    }
  }, [isApproved]);

  const status = user.application_status || "NotSubmitted";

  useEffect(() => {
    if (status === "Rejected") {
      fetchMyApplication();
    }
  }, [status]);

  const statusLabels = {
    NotSubmitted: "Application Not Submitted",
    Pending: "Application Pending",
    Approved: "Application Approved",
    Rejected: "Application Rejected",
  };
  const unreadCount = notifications.filter(
    (notification) => !notification.isRead
  ).length;

  async function handleNotificationClick(notification) {
    if (notification.isRead) return;

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API}/notifications/${notification._id}/read`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to mark as read");
      }

      setNotifications((previous) =>
        previous.map((item) =>
          item._id === notification._id
            ? { ...item, isRead: true }
            : item
        )
      );

    } catch (error) {
      console.error("Mark notification read error:", error);
      alert(error.message || "Unable to update notification");
    }
  }
  async function handleDeleteNotification(notificationId) {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this notification?"
    );

    if (!confirmDelete) return;

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API}/notifications/${notificationId}/delete`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Delete failed");
      }

      setNotifications((previous) =>
        previous.filter((item) => item._id !== notificationId)
      );
    } catch (error) {
      alert(error.message || "Unable to delete notification");
    }
  }
  async function handleClearAllNotifications() {
    if (notifications.length === 0) return;

    const confirmClear = window.confirm(
      "Are you sure you want to clear all notifications?"
    );

    if (!confirmClear) return;

    try {
      const token = localStorage.getItem("token");

      const response = await fetch(
        `${API}/notifications/clear-all`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Clear failed");
      }

      setNotifications([]);
    } catch (error) {
      alert(error.message || "Unable to clear notifications");
    }
  }
  function handleLogout() {
    localStorage.clear();
    setUser({});
    navigate("/login", { replace: true });
  }

  function openMenu(label) {
    if (label === "Profile") {
      setShowProfile(true);
      return;
    }

    setShowProfile(false);
    setActiveMenu(label);
  }

  return (
    <div className="user-layout">
      <aside className="user-sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-logo">
            <img src="/uks-logo.jpeg" alt="UKS Logo" />
          </div>

          <div>
            <h2>UKS</h2>
            <span>Student Portal</span>
          </div>
        </div>

        <div className="sidebar-user">
          <div className="user-avatar">
            {(user.name || "S").charAt(0).toUpperCase()}
          </div>
          <div className="sidebar-user-info">
            <strong>{user.name || "Student"}</strong>
            <span>Student Account</span>
          </div>
        </div>

        <p className="sidebar-heading">MAIN MENU</p>

        <nav className="sidebar-nav">
          <button
            className={`sidebar-link ${activeMenu === "Dashboard" && !showProfile ? "selected" : ""
              }`}
            onClick={() => openMenu("Dashboard")}
          >
            <span>🏠</span> Dashboard
          </button>

          {studyMenus.map((menu) => (
            <button
              key={menu.label}
              className={`sidebar-link ${activeMenu === menu.label && !showProfile ? "selected" : ""
                } ${!isApproved ? "menu-disabled" : ""}`}
              disabled={!isApproved}
              title={!isApproved ? "Available after admin approval" : menu.label}
              onClick={() => openMenu(menu.label)}
            >
              <span>{menu.icon}</span>
              {menu.label}
              {!isApproved && <span className="lock-icon">🔒</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <button
            className={`sidebar-link ${showProfile ? "selected" : ""}`}
            onClick={() => openMenu("Profile")}
          >
            <span>👤</span> My Profile
          </button>

          <button className="sidebar-link logout-link" onClick={handleLogout}>
            <span>↪</span> Logout
          </button>
        </div>
      </aside>

      <main className="user-main">
        <header className="dashboard-topbar">
          <div>
            <h1>{showProfile ? "My Profile" : activeMenu}</h1>
            <p>Welcome to your UKS student portal.</p>
          </div>
          {isApproved && (
            <button
              className="notification-bell-btn"
              onClick={() => {
                setShowProfile(false);
                setActiveMenu("Notifications");
              }}
              aria-label="Notifications"
            >
              🔔

              {unreadCount > 0 && (
                <span className="notification-count">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>
          )}
          <button
            className="topbar-avatar"
            onClick={() => setShowProfile(!showProfile)}
            aria-label="Toggle profile"
          >
            {(user.name || "S").charAt(0).toUpperCase()}
          </button>
        </header>

        {showProfile ? (
          <section className="dashboard-card profile-card">
            <h2>Student Profile</h2>
            <p className="card-description">
              Your account details
            </p>

            <div className="profile-details">
              <div>
                <span>Full Name</span>
                <strong>{user.name || "Not available"}</strong>
              </div>
              <div>
                <span>Email Address</span>
                <strong>{user.email || "Not available"}</strong>
              </div>
              <div>
                <span>Account Status</span>
                <strong>{user.status || "Not available"}</strong>
              </div>
              <div>
                <span>Application Status</span>
                <strong>{statusLabels[status] || status}</strong>
              </div>
            </div>

            <button
              className="primary-action"
              onClick={() => navigate("/application-form")}
            >
              {status === "NotSubmitted"
                ? "Complete Application"
                : "View Application"}
            </button>
          </section>
        ) : activeMenu === "Dashboard" ? (
          <>
            <section className="welcome-banner">
              <div>
                <span className="welcome-eyebrow">STUDENT DASHBOARD</span>
                <h2>Hello, {user.name || "Student"}! 👋</h2>
                <p>
                  Manage your student account and access your study materials.
                </p>
              </div>
              <div className="welcome-illustration">🎓</div>
            </section>

            <section className="dashboard-stats">
              <div className="dashboard-card stat-card">
                <span className="stat-icon">📋</span>
                <p>Application Status</p>
                <h3>{statusLabels[status] || status}</h3>
              </div>

              <div className="dashboard-card stat-card">
                <span className="stat-icon">📚</span>
                <p>Study Materials</p>
                <h3>{isApproved ? "Available" : "Locked"}</h3>
              </div>
            </section>

            <section className="dashboard-card next-step-card">
              <h2>
                {isApproved
                  ? "Your student resources are unlocked!"
                  : status === "Pending"
                    ? "Your application is under review"
                    : status === "Rejected"
                      ? "Your application was rejected"
                      : "Complete Your Application"}
              </h2>

              <div>
                <p>
                  {isApproved
                    ? "You can now access Syllabus, Resources, Question Papers and Fees Management from the sidebar."
                    : status === "Pending"
                      ? "Please wait while the admin reviews your application."
                      : status === "Rejected"
                        ? "Please check the Admin Remarks below."
                        : "Submit your application form. The study menus will become available after admin approval."}
                </p>

                {status === "Rejected" && (
                  <div className="rejection-reason">
                    <h3>Admin Remarks</h3>

                    {loadingApplication ? (
                      <p>Loading rejection reason...</p>
                    ) : (
                      <p>
                        {applicationRemarks ||
                          "No rejection reason provided by admin."}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {!isApproved && (
                <button
                  className="primary-action"
                  onClick={() => navigate("/application-form")}
                >
                  {status === "Pending" || status === "Rejected"
                    ? "View Application"
                    : "Fill Application Form"}
                </button>
              )}
            </section>
          </>
        ) : activeMenu === "Notifications" ? (
          <section className="dashboard-card student-notifications-page">

            <div className="student-notifications-header">
              <h2>My Notifications 🔔</h2>

              <div className="notification-header-actions">
                <span className="unread-label">
                  {unreadCount} Unread
                </span>

                <button
                  type="button"
                  className="clear-all-notifications-btn"
                  onClick={handleClearAllNotifications}
                  disabled={notifications.length === 0}
                >
                  Clear All
                </button>
              </div>
            </div>

            {loadingNotifications ? (
              <p>Loading notifications...</p>
            ) : notifications.length === 0 ? (
              <div className="empty-notifications">
                <span>🔔</span>
                <h3>No Notifications Yet</h3>
                <p>You will see batch announcements here.</p>
              </div>
            ) : (
              <div className="student-notification-list">

                {notifications.map((notification) => (
                  <div
                    key={notification._id}
                    className={`student-notification-card ${notification.isRead ? "read" : "unread"
                      }`}
                    onClick={() =>
                      handleNotificationClick(notification)
                    }
                  >
                    <div className="student-notification-title">
                      <h3>{notification.title}</h3>

                      <div className="student-notification-actions">
                        {!notification.isRead && (
                          <span className="new-notification-badge">New</span>
                        )}

                        <button
                          type="button"
                          className="delete-notification-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteNotification(notification._id);
                          }}
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <p>{notification.message}</p>

                    <div className="student-notification-meta">
                      <span>
                        Batch: {notification.batch?.batchName || "UKS"}
                      </span>

                      <span>
                        {new Date(
                          notification.sentAt
                        ).toLocaleString()}
                      </span>
                    </div>
                  </div>
                ))}

              </div>
            )}

          </section>

        ) : activeMenu === "Syllabus" ? (
          <StudentSyllabus />
        ) : activeMenu === "Resources" ? (
          <StudentResources />
        ) : activeMenu === "Question Papers" ? (
          <StudentQuestionPapers />
        ) : activeMenu === "Fees Management" ? (
          <StudentFees />
        ) : (
          <section className="dashboard-card next-step-card">
            <h2>{activeMenu}</h2>
            <p>
              {activeMenu} page will be connected here.
            </p>
          </section>
        )}

      </main>
    </div>
  );
}
