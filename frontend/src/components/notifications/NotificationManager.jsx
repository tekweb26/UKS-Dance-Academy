
import { useEffect, useState } from "react";
import "./NotificationManager.css";

const API = "/api";

export default function NotificationManager({
    mode = "batch",
    batchId = "",
    studentId = "",
    targetName = "",
}) {
    const [showForm, setShowForm] = useState(false);
    const [title, setTitle] = useState("");
    const [message, setMessage] = useState("");
    const [expiryOption, setExpiryOption] = useState("7");
    const [customExpiry, setCustomExpiry] = useState("");

    const [history, setHistory] = useState([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [sending, setSending] = useState(false);

    const isBatch = mode === "batch";

    const getExpiryDate = () => {
        const date = new Date();

        if (expiryOption === "custom") {
            if (!customExpiry) {
                throw new Error("Please select expiry date.");
            }

            const selectedDate = new Date(`${customExpiry}T23:59:59`);

            if (selectedDate <= new Date()) {
                throw new Error("Expiry date must be in the future.");
            }

            return selectedDate.toISOString();
        }

        date.setDate(date.getDate() + Number(expiryOption));
        return date.toISOString();
    };

    const fetchHistory = async () => {
        if (isBatch && !batchId) return;
        if (!isBatch && !studentId) return;

        try {
            setLoadingHistory(true);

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
                throw new Error(data.message || "Unable to load history.");
            }

            const notifications = data.notifications || [];

            const filtered = notifications.filter((item) => {
                if (isBatch) {
                    return (
                        item.recipientType === "Batch" &&
                        item.batch?._id === batchId
                    );
                }

                return (
                    item.recipientType === "Individual" &&
                    (
                        item.student?._id === studentId ||
                        item.recipients?.some(
                            (recipient) =>
                                (recipient?._id || recipient) === studentId
                        )
                    )
                );
            });

            setHistory(filtered);
        } catch (error) {
            console.error("Notification history error:", error);
            setHistory([]);
        } finally {
            setLoadingHistory(false);
        }
    };

    useEffect(() => {
        fetchHistory();
    }, [mode, batchId, studentId]);

    const handleSend = async (e) => {
        e.preventDefault();

        if (!title.trim() || !message.trim()) {
            alert("Please enter title and message.");
            return;
        }

        if (isBatch && !batchId) {
            alert("Please select a batch.");
            return;
        }

        if (!isBatch && !studentId) {
            alert("Student ID not found.");
            return;
        }

        try {
            setSending(true);

            const token = localStorage.getItem("token");
            const expiresAt = getExpiryDate();

            const endpoint = isBatch
                ? `${API}/notifications`
                : `${API}/notifications/individual`;

            const body = isBatch
                ? {
                    title: title.trim(),
                    message: message.trim(),
                    batchId,
                    expiresAt,
                }
                : {
                    title: title.trim(),
                    message: message.trim(),
                    studentId,
                    expiresAt,
                };

            const response = await fetch(endpoint, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(body),
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Failed to send notification.");
            }

            alert(
                isBatch
                    ? `Notification sent to ${data.recipientCount || 0} students!`
                    : "Individual notification sent successfully!"
            );

            setTitle("");
            setMessage("");
            setExpiryOption("7");
            setCustomExpiry("");
            setShowForm(false);

            await fetchHistory();
        } catch (error) {
            console.error("Send notification error:", error);
            alert(error.message || "Unable to send notification.");
        } finally {
            setSending(false);
        }
    };

    const handleDelete = async (notificationId) => {
        const confirmed = window.confirm(
            "Are you sure you want to permanently delete this notification?"
        );

        if (!confirmed) return;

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
                throw new Error(data.message || "Delete failed.");
            }

            setHistory((previous) =>
                previous.filter((item) => item._id !== notificationId)
            );

            alert("Notification deleted successfully.");
        } catch (error) {
            alert(error.message || "Unable to delete notification.");
        }
    };

    return (
        <section className="notification-manager">

            <div className="nm-action-header">
                <div>
                    <h3>
                        {isBatch
                            ? "Batch Notifications"
                            : "Individual Notification"}
                    </h3>

                    <p>
                        {isBatch
                            ? `Send updates to students in ${targetName || "this batch"}.`
                            : `Send a notification to ${targetName || "this student"} only.`}
                    </p>
                </div>

                <button
                    type="button"
                    className="nm-open-btn"
                    onClick={() => setShowForm(!showForm)}
                >
                    {showForm ? "✕ Close Form" : "✉ Send Notification"}
                </button>
            </div>

            {showForm && (
                <div className="nm-form-container">
                    <h3>Send Notification</h3>

                    <form onSubmit={handleSend}>
                        <label>Notification Title</label>

                        <input
                            type="text"
                            placeholder="Enter notification title"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            maxLength={100}
                            required
                        />

                        <label>Notification Message</label>

                        <textarea
                            placeholder="Write your notification message..."
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            maxLength={2000}
                            rows={4}
                            required
                        />

                        <label>Notification Expiry</label>

                        <select
                            value={expiryOption}
                            onChange={(e) => setExpiryOption(e.target.value)}
                        >
                            <option value="1">1 Day</option>
                            <option value="3">3 Days</option>
                            <option value="7">7 Days</option>
                            <option value="15">15 Days</option>
                            <option value="30">30 Days</option>
                            <option value="custom">Custom Date</option>
                        </select>

                        {expiryOption === "custom" && (
                            <>
                                <label>Select Expiry Date</label>

                                <input
                                    type="date"
                                    value={customExpiry}
                                    min={new Date().toLocaleDateString("en-CA")}
                                    onChange={(e) =>
                                        setCustomExpiry(e.target.value)
                                    }
                                    required
                                />
                            </>
                        )}

                        <div className="nm-form-actions">
                            <button
                                type="button"
                                className="nm-cancel-btn"
                                onClick={() => setShowForm(false)}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="nm-send-btn"
                                disabled={sending}
                            >
                                {sending ? "Sending..." : "Send Notification"}
                            </button>
                        </div>
                    </form>

                    <p className="nm-note">
                        {isBatch
                            ? "Only Active and Approved students will receive this notification."
                            : "This notification will be sent only to the selected student."}
                    </p>
                </div>
            )}

            <div className="nm-history">
                <div className="nm-history-header">
                    <h3>Notification History</h3>
                    <button
                        type="button"
                        className="nm-refresh-btn"
                        onClick={fetchHistory}
                        disabled={loadingHistory}
                    >
                        Refresh
                    </button>
                </div>

                {loadingHistory ? (
                    <p>Loading notification history...</p>
                ) : history.length === 0 ? (
                    <p>No notifications found.</p>
                ) : (
                    history.map((notification) => (
                        <div
                            className="nm-history-card"
                            key={notification._id}
                        >
                            <div className="nm-title-row">
                                <h4>{notification.title}</h4>

                                <button
                                    type="button"
                                    className="nm-delete-btn"
                                    onClick={() =>
                                        handleDelete(notification._id)
                                    }
                                >
                                    Delete
                                </button>
                            </div>

                            <p>{notification.message}</p>

                            <div className="nm-history-info">
                                <span>
                                    Sent:{" "}
                                    {new Date(
                                        notification.sentAt
                                    ).toLocaleString()}
                                </span>

                                <span>
                                    Recipients:{" "}
                                    {notification.recipients?.length || 0}
                                </span>

                                <span>
                                    Status: {notification.deliveryStatus}
                                </span>

                                {notification.expiresAt && (
                                    <span>
                                        Expires:{" "}
                                        {new Date(
                                            notification.expiresAt
                                        ).toLocaleString()}
                                    </span>
                                )}
                            </div>
                        </div>
                    ))
                )}
            </div>
        </section>
    );
}
