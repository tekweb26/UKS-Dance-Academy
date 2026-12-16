import React, { useEffect, useState } from "react";
import "./BatchManagement.css";
import { Users, Pencil, Trash2, Bell } from "lucide-react";
import NotificationManager from "../components/notifications/NotificationManager";
const API = "/api/batches";

const emptyForm = {
    batchName: "",
    danceStyle: "",
    branch: "",
    days: [],
    startTime: "",
    endTime: "",
    teacherName: "",
    teacherPhone: "",
    feeType: "Monthly",
    monthlyFee: "",
    quarterlyFee: "",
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

    const [activeBatchId, setActiveBatchId] = useState(null);
    const [students, setStudents] = useState([]);
    const [eligibleStudents, setEligibleStudents] = useState([]);
    const [selectedStudent, setSelectedStudent] = useState("");
    const [studentMonthlyFee, setStudentMonthlyFee] = useState("");
    const [studentQuarterlyFee, setStudentQuarterlyFee] = useState("");
    const [studentLoading, setStudentLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedBatch, setSelectedBatch] = useState("");
    const [allActiveBatches, setAllActiveBatches] = useState([]);
    const [changingStudentId, setChangingStudentId] = useState("");
    const [newBatchId, setNewBatchId] = useState({});
    const [notificationBatchId, setNotificationBatchId] = useState(null);

    const request = async (url, options = {}) => {
        const response = await fetch(url, {
            ...options,
            headers: {
                Authorization: `Bearer ${token}`,
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...options.headers,
            },
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Something went wrong");
        }

        return data;
    };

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

    const fetchBranches = async () => {
        try {
            const data = await request(`${API}/branches`);
            setBranches(data.branches || []);
        } catch (error) {
            console.error(error);
        }
    };
    const fetchActiveBatches = async () => {
        try {
            const data = await request(API);

            setAllActiveBatches(
                (data.batches || []).filter(
                    (batch) => batch.status === "Active"
                )
            );
        } catch (error) {
            console.error(error);
        }
    };
    useEffect(() => {
        fetchBatches();
        fetchBranches();
        fetchActiveBatches();
    }, []);

    const resetForm = () => {
        setForm(emptyForm);
        setEditingId(null);
        setShowForm(false);
    };

    const toggleDay = (day) => {
        setForm((prev) => ({
            ...prev,
            days: prev.days.includes(day)
                ? prev.days.filter((item) => item !== day)
                : [...prev.days, day],
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            const payload = {
                ...form,
                monthlyFee:
                    form.feeType === "Monthly" ? Number(form.monthlyFee) : 0,
                quarterlyFee:
                    form.feeType === "Quarterly" ? Number(form.quarterlyFee) : 0,
                maxStudents: Number(form.maxStudents),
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
            fetchBatches();
        } catch (error) {
            alert(error.message);
        }
    };

    const handleEdit = (batch) => {
        setEditingId(batch._id);
        setForm({
            batchName: batch.batchName || "",
            danceStyle: batch.danceStyle || "",
            branch: batch.branch || "",
            days: batch.days || [],
            startTime: batch.startTime || "",
            endTime: batch.endTime || "",
            teacherName: batch.teacherName || "",
            teacherPhone: batch.teacherPhone || "",
            feeType: batch.feeType || (Number(batch.quarterlyFee) > 0 ? "Quarterly" : "Monthly"),
            monthlyFee: batch.monthlyFee ?? "",
            quarterlyFee: batch.quarterlyFee ?? "",
            maxStudents: batch.maxStudents || 20,
            status: batch.status || "Active",
        });
        setShowForm(true);
    };

    const handleDelete = async (id) => {
        if (!window.confirm("Are you sure you want to delete this batch?")) {
            return;
        }

        try {
            const data = await request(`${API}/${id}`, {
                method: "DELETE",
            });

            alert(data.message);
            if (activeBatchId === id) {
                setActiveBatchId(null);
            }
            fetchBatches();
        } catch (error) {
            alert(error.message);
        }
    };

    const openStudents = async (batch) => {
        if (activeBatchId === batch._id) {
            setActiveBatchId(null);
            return;
        }

        setActiveBatchId(batch._id);
        setStudentLoading(true);
        setStudents([]);
        setEligibleStudents([]);
        setSelectedStudent("");
        setStudentMonthlyFee(batch.monthlyFee);
        setStudentQuarterlyFee(batch.quarterlyFee);

        try {
            const [studentData, eligibleData] = await Promise.all([
                request(`${API}/${batch._id}/students`),
                request(`${API}/${batch._id}/eligible-students`),
            ]);

            setStudents(studentData.students || []);
            setEligibleStudents(eligibleData.students || []);
        } catch (error) {
            alert(error.message);
        } finally {
            setStudentLoading(false);
        }
    };

    const handleStudentSelect = (studentId) => {
        setSelectedStudent(studentId);

        const student = eligibleStudents.find(
            (item) => item._id === studentId
        );

        if (student) {
            setStudentMonthlyFee(student.monthlyFee);
            setStudentQuarterlyFee(student.quarterlyFee);
        }
    };

    const handleAddStudent = async (e) => {
        e.preventDefault();

        if (!selectedStudent) {
            alert("Please select a student");
            return;
        }

        try {
            const data = await request(`${API}/${activeBatchId}/students`, {
                method: "POST",
                body: JSON.stringify({
                    studentId: selectedStudent,

                }),
            });

            alert(data.message);
            setSelectedStudent("");

            const batch = batches.find((item) => item._id === activeBatchId);
            if (batch) await openStudents(batch);
            await fetchBatches();
        } catch (error) {
            alert(error.message);
        }
    };

    const handleRemoveStudent = async (studentId) => {
        if (!window.confirm("Remove this student from the batch?")) return;

        try {
            const data = await request(
                `${API}/${activeBatchId}/students/${studentId}`,
                { method: "DELETE" }
            );

            alert(data.message);

            const batch = batches.find((item) => item._id === activeBatchId);
            if (batch) await openStudents(batch);
            await fetchBatches();
        } catch (error) {
            alert(error.message);
        }
    };
    const handleChangeBatch = async (studentId) => {
        const batchId = newBatchId[studentId];

        if (!batchId) {
            alert("Please select a new batch");
            return;
        }

        if (!window.confirm("Are you sure you want to change this student's batch?")) {
            return;
        }

        try {
            const data = await request(
                `${API}/admin/students/${studentId}/batch`,
                {
                    method: "PATCH",
                    body: JSON.stringify({ batchId }),
                }
            );

            alert(data.message);

            setChangingStudentId("");

            const currentBatch = batches.find(
                (item) => item._id === activeBatchId
            );

            if (currentBatch) {
                await openStudents(currentBatch);
            }

            await fetchBatches();
            await fetchActiveBatches();

        } catch (error) {
            alert(error.message);
        }
    };
    const formatTime = (time) => {
        if (!time) return "-";

        const [hour, minute] = time.split(":");
        const date = new Date();
        date.setHours(Number(hour), Number(minute));

        return date.toLocaleTimeString("en-IN", {
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
        });
    };


    const filteredBatches = batches.filter((batch) => {

        const searchMatch =
            batch.batchName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            batch.teacherName?.toLowerCase().includes(searchTerm.toLowerCase());

        const batchMatch =
            !selectedBatch || batch.batchName === selectedBatch;

        const branchMatch =
            !selectedBranch || batch.branch === selectedBranch;

        const teacherMatch =
            !selectedTeacher || batch.teacherName === selectedTeacher;

        return searchMatch && batchMatch && branchMatch && teacherMatch;
    });

    return (
        <div className="batch-management-page">



            {/* Batch Form */}
            {showForm && (
                <div className="batch-form-overlay">
                    <form className="batch-form batch-form-large" onSubmit={handleSubmit}>
                        <h2>{editingId ? "Edit Batch" : "Add New Batch"}</h2>

                        <div className="batch-form-grid">
                            <label>
                                Batch Name *
                                <input
                                    required
                                    value={form.batchName}
                                    onChange={(e) =>
                                        setForm({ ...form, batchName: e.target.value })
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
                                        setForm({ ...form, danceStyle: e.target.value })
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
                                        setForm({ ...form, branch: e.target.value })
                                    }
                                >
                                    <option value="">Select Branch</option>
                                    {branches.map((branch) => (
                                        <option key={branch._id || branch.id} value={branch.branch_name}>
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
                                        setForm({ ...form, teacherName: e.target.value })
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
                                            teacherPhone: e.target.value.replace(/\D/g, "").slice(0, 10),
                                        })
                                    }
                                    placeholder="10 digit phone number"
                                />
                            </label>

                            <label>
                                Start Time *
                                <input
                                    required
                                    type="time"
                                    value={form.startTime}
                                    onChange={(e) =>
                                        setForm({ ...form, startTime: e.target.value })
                                    }
                                />
                            </label>

                            <label>
                                End Time *
                                <input
                                    required
                                    type="time"
                                    value={form.endTime}
                                    onChange={(e) =>
                                        setForm({ ...form, endTime: e.target.value })
                                    }
                                />
                            </label>

                            <label>
                                Fee Type *
                                <select
                                    required
                                    value={form.feeType}
                                    onChange={(e) =>
                                        setForm({
                                            ...form,
                                            feeType: e.target.value,
                                            monthlyFee: "",
                                            quarterlyFee: "",
                                        })
                                    }
                                >
                                    <option value="Monthly">Monthly</option>
                                    <option value="Quarterly">Quarterly</option>
                                </select>
                            </label>

                            {form.feeType === "Monthly" && (
                                <label>
                                    Monthly Fee (₹) *
                                    <input
                                        required
                                        type="number"
                                        min="0"
                                        value={form.monthlyFee}
                                        onChange={(e) =>
                                            setForm({ ...form, monthlyFee: e.target.value })
                                        }
                                        placeholder="Enter Monthly Fee"
                                    />
                                </label>
                            )}

                            {form.feeType === "Quarterly" && (
                                <label>
                                    Quarterly Fee (₹) *
                                    <input
                                        required
                                        type="number"
                                        min="0"
                                        value={form.quarterlyFee}
                                        onChange={(e) =>
                                            setForm({ ...form, quarterlyFee: e.target.value })
                                        }
                                        placeholder="Enter Quarterly Fee"
                                    />
                                </label>
                            )}

                            <label>
                                Maximum Students *
                                <input
                                    required
                                    type="number"
                                    min="1"
                                    value={form.maxStudents}
                                    onChange={(e) =>
                                        setForm({ ...form, maxStudents: e.target.value })
                                    }
                                />
                            </label>

                            <label>
                                Batch Status
                                <select
                                    value={form.status}
                                    onChange={(e) =>
                                        setForm({ ...form, status: e.target.value })
                                    }
                                >
                                    <option value="Active">Active</option>
                                    <option value="Inactive">Inactive</option>
                                </select>
                            </label>
                        </div>

                        <div className="batch-days-field">
                            <strong>Class Days *</strong>
                            <div className="batch-days-options">
                                {weekDays.map((day) => (
                                    <label key={day}>
                                        <input
                                            type="checkbox"
                                            checked={form.days.includes(day)}
                                            onChange={() => toggleDay(day)}
                                        />
                                        {day.slice(0, 3)}
                                    </label>
                                ))}
                            </div>
                        </div>

                        <div className="batch-form-actions">
                            <button type="button" onClick={resetForm}>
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

                {/* Search Bar */}
                <input
                    type="text"
                    className="batch-search-input"
                    placeholder="Search batch or teacher..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />

                {/* Batch Filter */}
                <select
                    value={selectedBatch}
                    onChange={(e) => setSelectedBatch(e.target.value)}
                >
                    <option value="">All Batches</option>

                    {[...new Set(batches.map((batch) => batch.batchName))]
                        .filter(Boolean)
                        .map((batchName) => (
                            <option key={batchName} value={batchName}>
                                {batchName}
                            </option>
                        ))}
                </select>

                {/* Branch Filter */}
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

                {/* Teacher Filter */}
                <select
                    value={selectedTeacher}
                    onChange={(e) => setSelectedTeacher(e.target.value)}
                >
                    <option value="">All Teachers</option>

                    {[...new Set(batches.map((batch) => batch.teacherName))]
                        .filter(Boolean)
                        .map((teacher) => (
                            <option key={teacher} value={teacher}>
                                {teacher}
                            </option>
                        ))}
                </select>

                {/* Add Batch Button */}
                <button
                    className="add-batch-btn"
                    onClick={() => {
                        setForm(emptyForm);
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
                                            <strong>{(batch.days || []).map((d) => d.slice(0, 3)).join(", ")}</strong>
                                            <br />
                                            {formatTime(batch.startTime)} - {formatTime(batch.endTime)}
                                        </td>
                                        <td>
                                            {batch.teacherName}
                                            <br />
                                            <small>{batch.teacherPhone}</small>
                                        </td>
                                        <td>
                                            {batch.feeType === "Monthly"
                                                ? `Monthly - ₹${batch.monthlyFee}`
                                                : `Quarterly - ₹${batch.quarterlyFee}`}
                                        </td>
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
                                                            notificationBatchId === batch._id ? null : batch._id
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
                                                    title="Delete Batch"
                                                    onClick={() => handleDelete(batch._id)}
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                    {notificationBatchId === batch._id && (
                                        <tr>
                                            <td colSpan="9">
                                                <div className="batch-notification-panel">
                                                    <div className="batch-notification-header">
                                                        <h3>Batch Notification — {batch.batchName}</h3>

                                                        <button
                                                            type="button"
                                                            onClick={() => setNotificationBatchId(null)}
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
                                    {activeBatchId === batch._id && (
                                        <tr>
                                            <td colSpan="9">
                                                <div className="batch-students-panel">
                                                    <h3>Students — {batch.batchName}</h3>

                                                    {studentLoading ? (
                                                        <p>Loading students...</p>
                                                    ) : (
                                                        <>
                                                            <form
                                                                className="enroll-student-form"
                                                                onSubmit={handleAddStudent}
                                                            >
                                                                <h4>Add Student to Batch</h4>

                                                                <select
                                                                    value={selectedStudent}
                                                                    onChange={(e) =>
                                                                        handleStudentSelect(e.target.value)
                                                                    }
                                                                    required
                                                                >
                                                                    <option value="">Select Eligible Student</option>
                                                                    {eligibleStudents.map((student) => (
                                                                        <option key={student._id} value={student._id}>
                                                                            {student.name} — {student.phone}
                                                                        </option>
                                                                    ))}
                                                                </select>

                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    required
                                                                    placeholder="Monthly Fee"
                                                                    value={studentMonthlyFee}
                                                                    onChange={(e) =>
                                                                        setStudentMonthlyFee(e.target.value)
                                                                    }
                                                                />

                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    required
                                                                    placeholder="Quarterly Fee"
                                                                    value={studentQuarterlyFee}
                                                                    onChange={(e) =>
                                                                        setStudentQuarterlyFee(e.target.value)
                                                                    }
                                                                />

                                                                <button type="submit" disabled={!eligibleStudents.length}>
                                                                    Add Student
                                                                </button>
                                                            </form>

                                                            <h4>Enrolled Students ({students.length})</h4>

                                                            <div className="batch-table-container">
                                                                <table className="batch-table student-table">
                                                                    <thead>
                                                                        <tr>
                                                                            <th>Student ID</th>
                                                                            <th>Name</th>
                                                                            <th>Email</th>
                                                                            <th>Phone</th>
                                                                            <th>Monthly Fee</th>
                                                                            <th>Quarterly Fee</th>
                                                                            <th>Action</th>
                                                                            <th>Change Batch</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody>
                                                                        {students.length === 0 ? (
                                                                            <tr>
                                                                                <td colSpan="8">No students enrolled yet.</td>
                                                                            </tr>
                                                                        ) : (
                                                                            students.map((student) => (
                                                                                <tr key={student.enrollmentId}>
                                                                                    <td>{student.studentNumber || "-"}</td>
                                                                                    <td>{student.name}</td>
                                                                                    <td>{student.email}</td>
                                                                                    <td>{student.phone}</td>
                                                                                    <td>{student.feeType}</td>
                                                                                    <td>₹{student.feeAmount}</td>
                                                                                    <td>
                                                                                        <select
                                                                                            value={newBatchId[student.studentId] || ""}
                                                                                            onChange={(e) =>
                                                                                                setNewBatchId((prev) => ({
                                                                                                    ...prev,
                                                                                                    [student.studentId]: e.target.value,
                                                                                                }))
                                                                                            }
                                                                                        >
                                                                                            <option value="">Select New Batch</option>

                                                                                            {allActiveBatches
                                                                                                .filter((batch) => batch._id !== activeBatchId)
                                                                                                .map((batch) => (
                                                                                                    <option key={batch._id} value={batch._id}>
                                                                                                        {batch.batchName} - {batch.branch}
                                                                                                    </option>
                                                                                                ))}
                                                                                        </select>

                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => handleChangeBatch(student.studentId)}
                                                                                        >
                                                                                            Change Batch
                                                                                        </button>
                                                                                    </td>

                                                                                    <td>
                                                                                        <button
                                                                                            className="delete-batch-btn"
                                                                                            onClick={() =>
                                                                                                handleRemoveStudent(student.studentId)
                                                                                            }
                                                                                        >
                                                                                            Remove
                                                                                        </button>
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