
import React, { useEffect, useState } from "react";
import "./BatchManagement.css";
import { Users, Pencil, Trash2, Bell } from "lucide-react";
import NotificationManager from "../components/notifications/NotificationManager";

const API = "/api/batches";

const emptyForm = {
    batchName: "",
    danceStyle: "",
    branch: "",
    schedule: [
        {
            day: "Monday",
            startTime: "18:00",
            endTime: "19:00",
        },
    ],
    teacherName: "",
    teacherPhone: "",
    monthlyFee: "",
    maxStudents: 20,
    status: "Active",
};

const weekDays = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
];

const BatchManagement = () => {
    const token = localStorage.getItem("token");

    const [batches, setBatches] = useState([]);
    const [branches, setBranches] = useState([]);
    const [loading, setLoading] = useState(true);

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [form, setForm] = useState(emptyForm);

    const [selectedBranch, setSelectedBranch] = useState("");
    const [selectedTeacher, setSelectedTeacher] = useState("");
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedBatch, setSelectedBatch] = useState("");

    const [activeBatchId, setActiveBatchId] = useState(null);
    const [students, setStudents] = useState([]);
    const [studentLoading, setStudentLoading] = useState(false);

    const [notificationBatchId, setNotificationBatchId] = useState(null);

    // API Request
    const request = async (url, options = {}) => {
        const response = await fetch(url, {
            ...options,
            headers: {
                Authorization: `Bearer ${token}`,
                ...(options.body
                    ? { "Content-Type": "application/json" }
                    : {}),
                ...options.headers,
            },
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Something went wrong");
        }

        return data;
    };

    // Fetch batches
    const fetchBatches = async () => {
        try {
            const data = await request(API);
            setBatches(data.batches || []);
        } catch (error) {
            alert(error.message);
        } finally {
            setLoading(false);
        }
    };

    // Fetch branches
    const fetchBranches = async () => {
        try {
            const data = await request(`${API}/branches`);

            setBranches(
                (data.branches || []).filter(
                    (branch) => branch.status !== "Inactive"
                )
            );
        } catch (error) {
            console.error(error);
        }
    };

    useEffect(() => {
        fetchBatches();
        fetchBranches();
    }, []);

    // Reset form
    const resetForm = () => {
        setForm({
            ...emptyForm,
            schedule: [...emptyForm.schedule],
        });

        setEditingId(null);
        setShowForm(false);
    };

    // Add schedule row
    const addScheduleRow = () => {
        const usedDays = form.schedule.map((item) => item.day);

        const nextDay = weekDays.find(
            (day) => !usedDays.includes(day)
        );

        if (!nextDay) {
            alert("All days have already been added.");
            return;
        }

        setForm((prev) => ({
            ...prev,
            schedule: [
                ...prev.schedule,
                {
                    day: nextDay,
                    startTime: "18:00",
                    endTime: "19:00",
                },
            ],
        }));
    };

    // Update schedule
    const updateScheduleRow = (index, field, value) => {
        setForm((prev) => ({
            ...prev,
            schedule: prev.schedule.map((item, i) =>
                i === index
                    ? { ...item, [field]: value }
                    : item
            ),
        }));
    };

    // Remove schedule row
    const removeScheduleRow = (index) => {
        if (form.schedule.length === 1) {
            alert("At least one schedule is required.");
            return;
        }

        setForm((prev) => ({
            ...prev,
            schedule: prev.schedule.filter(
                (_, i) => i !== index
            ),
        }));
    };

    // Format time into AM/PM
    const formatTime = (time) => {
        if (!time) return "-";

        const [hours, minutes] = time.split(":");

        const date = new Date();
        date.setHours(Number(hours), Number(minutes), 0, 0);

        return date.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
        });
    };

    // Submit batch
    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            if (!form.schedule.length) {
                alert("Please add at least one schedule.");
                return;
            }

            const usedDays = form.schedule.map(
                (item) => item.day
            );

            if (new Set(usedDays).size !== usedDays.length) {
                alert("Duplicate schedule days are not allowed.");
                return;
            }

            for (const item of form.schedule) {
                if (item.endTime <= item.startTime) {
                    alert(
                        `End time must be after start time on ${item.day}.`
                    );
                    return;
                }
            }

            const payload = {
                batchName: form.batchName,
                danceStyle: form.danceStyle,
                branch: form.branch,
                schedule: form.schedule,
                teacherName: form.teacherName,
                teacherPhone: form.teacherPhone,
                monthlyFee: Number(form.monthlyFee),
                maxStudents: Number(form.maxStudents),
                status: form.status,
            };

            const data = await request(
                editingId ? `${API}/${editingId}` : API,
                {
                    method: editingId ? "PUT" : "POST",
                    body: JSON.stringify(payload),
                }
            );

            alert(data.message || "Batch saved successfully");

            resetForm();
            await fetchBatches();

        } catch (error) {
            alert(error.message);
        }
    };

    // Edit batch
    const handleEdit = (batch) => {
        setEditingId(batch._id);

        setForm({
            batchName: batch.batchName || "",
            danceStyle: batch.danceStyle || "",
            branch: batch.branch || "",

            schedule: batch.schedule?.length
                ? batch.schedule.map((item) => ({
                    day: item.day,
                    startTime: item.startTime,
                    endTime: item.endTime,
                }))
                : [...emptyForm.schedule],

            teacherName: batch.teacherName || "",
            teacherPhone: batch.teacherPhone || "",
            monthlyFee: batch.monthlyFee ?? "",
            maxStudents: batch.maxStudents || 20,
            status: batch.status || "Active",
        });

        setShowForm(true);
    };

    // Deactivate batch
    const handleDelete = async (id) => {
        if (
            !window.confirm(
                "Are you sure you want to deactivate this batch?"
            )
        ) {
            return;
        }

        try {
            const data = await request(`${API}/${id}`, {
                method: "DELETE",
            });

            alert(data.message);

            if (activeBatchId === id) {
                setActiveBatchId(null);
                setStudents([]);
            }

            await fetchBatches();

        } catch (error) {
            alert(error.message);
        }
    };

    // View enrolled students
    const openStudents = async (batch) => {
        if (activeBatchId === batch._id) {
            setActiveBatchId(null);
            setStudents([]);
            return;
        }

        setActiveBatchId(batch._id);
        setStudents([]);
        setStudentLoading(true);

        try {
            const data = await request(
                `${API}/${batch._id}/students`
            );

            setStudents(data.students || []);

        } catch (error) {
            alert(error.message);
        } finally {
            setStudentLoading(false);
        }
    };

    // Batch filters
    const filteredBatches = batches.filter((batch) => {
        const searchMatch =
            batch.batchName
                ?.toLowerCase()
                .includes(searchTerm.toLowerCase()) ||
            batch.teacherName
                ?.toLowerCase()
                .includes(searchTerm.toLowerCase());

        const batchMatch =
            !selectedBatch ||
            batch.batchName === selectedBatch;

        const branchMatch =
            !selectedBranch ||
            batch.branch === selectedBranch;

        const teacherMatch =
            !selectedTeacher ||
            batch.teacherName === selectedTeacher;

        return (
            searchMatch &&
            batchMatch &&
            branchMatch &&
            teacherMatch
        );
    });

    return (
        <div className="batch-management-page">

            {/* Batch Form */}
            {showForm && (
                <div className="batch-form-overlay">
                    <form
                        className="batch-form batch-form-large"
                        onSubmit={handleSubmit}
                    >
                        <h2>
                            {editingId ? "Edit Batch" : "Add New Batch"}
                        </h2>

                        <div className="batch-form-grid">

                            <label>
                                Batch Name *
                                <input
                                    required
                                    value={form.batchName}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            batchName: e.target.value,
                                        })
                                    }
                                    placeholder="Example: Kathak Evening Batch"
                                />
                            </label>

                            <label>
                                Dance Style *
                                <select
                                    required
                                    value={form.danceStyle}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            danceStyle: e.target.value,
                                        })
                                    }
                                >
                                    <option value="">Select Dance Style</option>
                                    <option value="Kathak">Kathak</option>
                                    <option value="Bharatanatyam">Bharatanatyam</option>
                                    <option value="Odissi">Odissi</option>
                                </select>
                            </label>

                            <label>
                                Branch *
                                <select
                                    required
                                    value={form.branch}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            branch: e.target.value,
                                        })
                                    }
                                >
                                    <option value="">Select Branch</option>

                                    {branches.map((branch) => (
                                        <option
                                            key={branch._id || branch.id}
                                            value={branch.branch_name}
                                        >
                                            {branch.branch_name}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <label>
                                Teacher Name *
                                <input
                                    required
                                    value={form.teacherName}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            teacherName: e.target.value,
                                        })
                                    }
                                    placeholder="Teacher Name"
                                />
                            </label>

                            <label>
                                Teacher Phone *
                                <input
                                    required
                                    type="tel"
                                    maxLength="10"
                                    pattern="[6-9][0-9]{9}"
                                    value={form.teacherPhone}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            teacherPhone: e.target.value
                                                .replace(/\D/g, "")
                                                .slice(0, 10),
                                        })
                                    }
                                    placeholder="10 digit phone number"
                                />
                            </label>

                        </div>

                        {/* Batch Schedule */}
                        <div className="batch-schedule-section">
                            <div className="schedule-heading">
                                <h3>Batch Schedule</h3>

                                <button
                                    type="button"
                                    onClick={addScheduleRow}
                                >
                                    + Add Schedule
                                </button>
                            </div>

                            {form.schedule.map((item, index) => (
                                <div
                                    className="schedule-row"
                                    key={index}
                                >
                                    <div className="schedule-field">
                                        <label>Day</label>

                                        <select
                                            value={item.day}
                                            onChange={(e) =>
                                                updateScheduleRow(
                                                    index,
                                                    "day",
                                                    e.target.value
                                                )
                                            }
                                        >
                                            {weekDays.map((day) => (
                                                <option
                                                    key={day}
                                                    value={day}
                                                    disabled={form.schedule.some(
                                                        (s, i) =>
                                                            s.day === day &&
                                                            i !== index
                                                    )}
                                                >
                                                    {day}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="schedule-field">
                                        <label>Start Time</label>

                                        <input
                                            type="time"
                                            value={item.startTime}
                                            onChange={(e) =>
                                                updateScheduleRow(
                                                    index,
                                                    "startTime",
                                                    e.target.value
                                                )
                                            }
                                        />
                                    </div>

                                    <div className="schedule-field">
                                        <label>End Time</label>

                                        <input
                                            type="time"
                                            value={item.endTime}
                                            onChange={(e) =>
                                                updateScheduleRow(
                                                    index,
                                                    "endTime",
                                                    e.target.value
                                                )
                                            }
                                        />
                                    </div>

                                    <button
                                        type="button"
                                        className="remove-schedule-btn"
                                        onClick={() =>
                                            removeScheduleRow(index)
                                        }
                                    >
                                        Remove
                                    </button>
                                </div>
                            ))}
                        </div>

                        <div className="batch-form-grid">

                            <label>
                                Monthly Fee (₹) *
                                <input
                                    required
                                    type="number"
                                    min="0"
                                    value={form.monthlyFee}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            monthlyFee: e.target.value,
                                        })
                                    }
                                    placeholder="Enter Monthly Fee"
                                />
                            </label>

                            <label>
                                Maximum Students *
                                <input
                                    required
                                    type="number"
                                    min="1"
                                    value={form.maxStudents}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            maxStudents: e.target.value,
                                        })
                                    }
                                />
                            </label>

                            <label>
                                Batch Status
                                <select
                                    value={form.status}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            status: e.target.value,
                                        })
                                    }
                                >
                                    <option value="Active">Active</option>
                                    <option value="Inactive">Inactive</option>
                                </select>
                            </label>

                        </div>

                        <div className="batch-form-actions">
                            <button
                                type="button"
                                onClick={resetForm}
                            >
                                Cancel
                            </button>

                            <button type="submit">
                                {editingId ? "Update Batch" : "Save Batch"}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {/* Filters */}
            <div className="batch-filters">

                <input
                    type="text"
                    className="batch-search-input"
                    placeholder="Search batch or teacher..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />

                <select
                    value={selectedBatch}
                    onChange={(e) => setSelectedBatch(e.target.value)}
                >
                    <option value="">All Batches</option>

                    {[...new Set(
                        batches.map((batch) => batch.batchName)
                    )]
                        .filter(Boolean)
                        .map((batchName) => (
                            <option key={batchName} value={batchName}>
                                {batchName}
                            </option>
                        ))}
                </select>

                <select
                    value={selectedBranch}
                    onChange={(e) => setSelectedBranch(e.target.value)}
                >
                    <option value="">All Branches</option>

                    {branches.map((branch) => (
                        <option
                            key={branch._id || branch.id}
                            value={branch.branch_name}
                        >
                            {branch.branch_name}
                        </option>
                    ))}
                </select>

                <select
                    value={selectedTeacher}
                    onChange={(e) => setSelectedTeacher(e.target.value)}
                >
                    <option value="">All Teachers</option>

                    {[...new Set(
                        batches.map((batch) => batch.teacherName)
                    )]
                        .filter(Boolean)
                        .map((teacher) => (
                            <option key={teacher} value={teacher}>
                                {teacher}
                            </option>
                        ))}
                </select>

                <button
                    type="button"
                    className="add-batch-btn"
                    onClick={() => {
                        setForm({
                            ...emptyForm,
                            schedule: [...emptyForm.schedule],
                        });
                        setEditingId(null);
                        setShowForm(true);
                    }}
                >
                    + Add Batch
                </button>
            </div>

            {/* Batch Table */}
            <div className="batch-table-container">
                <table className="batch-table">
                    <thead>
                        <tr>
                            <th>Batch</th>
                            <th>Dance Style</th>
                            <th>Branch</th>
                            <th>Days & Time</th>
                            <th>Teacher</th>
                            <th>Fees</th>
                            <th>Students</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="9">Loading batches...</td>
                            </tr>
                        ) : filteredBatches.length === 0 ? (
                            <tr>
                                <td colSpan="9">No batches found</td>
                            </tr>
                        ) : (
                            filteredBatches.map((batch) => (
                                <React.Fragment key={batch._id}>
                                    <tr>
                                        <td>{batch.batchName}</td>
                                        <td>{batch.danceStyle}</td>
                                        <td>{batch.branch}</td>

                                        <td>
                                            {batch.schedule?.map(
                                                (item, index) => (
                                                    <div key={index}>
                                                        {item.day} :{" "}
                                                        {formatTime(item.startTime)}
                                                        {" - "}
                                                        {formatTime(item.endTime)}
                                                    </div>
                                                )
                                            )}
                                        </td>

                                        <td>
                                            {batch.teacherName}
                                            <br />
                                            <small>{batch.teacherPhone}</small>
                                        </td>

                                        <td>Monthly - ₹{batch.monthlyFee}</td>

                                        <td>
                                            {batch.studentCount || 0} / {batch.maxStudents}
                                        </td>

                                        <td>{batch.status}</td>

                                        <td>
                                            <div className="action-icons">
                                                <button
                                                    type="button"
                                                    className="view-icon"
                                                    title="View Students"
                                                    onClick={() => openStudents(batch)}
                                                >
                                                    <Users size={18} />
                                                </button>

                                                <button
                                                    type="button"
                                                    className="notification-icon"
                                                    title="Send Batch Notification"
                                                    onClick={() =>
                                                        setNotificationBatchId(
                                                            notificationBatchId === batch._id
                                                                ? null
                                                                : batch._id
                                                        )
                                                    }
                                                >
                                                    <Bell size={18} />
                                                </button>

                                                <button
                                                    type="button"
                                                    className="edit-icon"
                                                    title="Edit Batch"
                                                    onClick={() => handleEdit(batch)}
                                                >
                                                    <Pencil size={18} />
                                                </button>

                                                <button
                                                    type="button"
                                                    className="delete-icon"
                                                    title="Deactivate Batch"
                                                    onClick={() => handleDelete(batch._id)}
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>

                                    {/* Notification Panel */}
                                    {notificationBatchId === batch._id && (
                                        <tr>
                                            <td colSpan="9">
                                                <div className="batch-notification-panel">
                                                    <div className="batch-notification-header">
                                                        <h3>
                                                            Batch Notification — {batch.batchName}
                                                        </h3>

                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setNotificationBatchId(null)
                                                            }
                                                        >
                                                            ✕ Close
                                                        </button>
                                                    </div>

                                                    <NotificationManager
                                                        mode="batch"
                                                        batchId={batch._id}
                                                        targetName={batch.batchName}
                                                    />
                                                </div>
                                            </td>
                                        </tr>
                                    )}

                                    {/* Enrolled Students */}
                                    {activeBatchId === batch._id && (
                                        <tr>
                                            <td colSpan="9">
                                                <div className="batch-students-panel">
                                                    <h3>
                                                        Students — {batch.batchName}
                                                    </h3>

                                                    {studentLoading ? (
                                                        <p>Loading students...</p>
                                                    ) : (
                                                        <>
                                                            <h4>
                                                                Enrolled Students ({students.length})
                                                            </h4>

                                                            <div className="batch-table-container">
                                                                <table className="batch-table student-table">
                                                                    <thead>
                                                                        <tr>
                                                                            <th>Student ID</th>
                                                                            <th>Name</th>
                                                                            <th>Email</th>
                                                                            <th>Phone</th>
                                                                            <th>Fee Type</th>
                                                                            <th>Fee Amount</th>
                                                                        </tr>
                                                                    </thead>

                                                                    <tbody>
                                                                        {students.length === 0 ? (
                                                                            <tr>
                                                                                <td colSpan="6">
                                                                                    No students enrolled yet.
                                                                                </td>
                                                                            </tr>
                                                                        ) : (
                                                                            students.map((student) => (
                                                                                <tr key={student.enrollmentId}>
                                                                                    <td>
                                                                                        {student.studentNumber || "-"}
                                                                                    </td>
                                                                                    <td>{student.name}</td>
                                                                                    <td>{student.email}</td>
                                                                                    <td>{student.phone}</td>
                                                                                    <td>{student.feeType || "-"}</td>
                                                                                    <td>
                                                                                        ₹{student.feeAmount ?? "-"}
                                                                                    </td>
                                                                                </tr>
                                                                            ))
                                                                        )}
                                                                    </tbody>
                                                                </table>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </React.Fragment>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default BatchManagement;
