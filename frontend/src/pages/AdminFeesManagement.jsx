
import React, { useEffect, useState } from "react";
import "./AdminFeesManagement.css";

const API = `${import.meta.env.BACKEND_API_URL}/api`;

const AdminFeesManagement = () => {
  const [batches, setBatches] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState("");
  const [selectedEnrollment, setSelectedEnrollment] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [loading, setLoading] = useState(false);
  const [loadingStudents, setLoadingStudents] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [feeRecords, setFeeRecords] = useState([]);
  const [pendingPayments, setPendingPayments] = useState([]);

  const [showFeeForm, setShowFeeForm] = useState(false);
  const [feeCreationMode, setFeeCreationMode] = useState("individual");
  const [excludedStudentIds, setExcludedStudentIds] = useState([]);

  const token = localStorage.getItem("token");

  const headers = {
    Authorization: `Bearer ${token}`,
  };

  const eligibleStudents = students.filter(
    (student) =>
      student.studentStatus === "Active" &&
      student.applicationStatus === "Approved"
  );

  const fetchBatches = async () => {
    try {
      const response = await fetch(`${API}/batches`, {
        headers,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch batches.");
      }

      setBatches(data.batches || []);
    } catch (err) {
      setError(err.message);
    }
  };

  const fetchFeeRecords = async () => {
    try {
      const response = await fetch(`${API}/fees/records`, {
        headers,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch fee records.");
      }

      setFeeRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    }
  };

  const fetchPendingPayments = async () => {
    try {
      const response = await fetch(`${API}/fees/payments/pending`, {
        headers,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch pending payments.");
      }

      setPendingPayments(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    }
  };

  const fetchStudents = async (batchId) => {
    setStudents([]);
    setSelectedEnrollment("");
    setExcludedStudentIds([]);

    if (!batchId) return;

    try {
      setLoadingStudents(true);

      const response = await fetch(
        `${API}/batches/${batchId}/students`,
        {
          headers,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to fetch students.");
      }

      setStudents(data.students || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingStudents(false);
    }
  };

  useEffect(() => {
    fetchBatches();
    fetchFeeRecords();
    fetchPendingPayments();
  }, []);

  const handleBatchChange = (value) => {
    setSelectedBatch(value);
    setSelectedEnrollment("");
    setExcludedStudentIds([]);
    setError("");
    setMessage("");

    fetchStudents(value);
  };

  const handleExcludeStudent = (studentId) => {
    setExcludedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleApprovePayment = async (paymentId) => {
    const verificationNote =
      window.prompt("Enter verification note (optional):") || "";

    try {
      setError("");
      setMessage("");

      const response = await fetch(
        `${API}/fees/payments/${paymentId}/approve`,
        {
          method: "PATCH",
          headers: {
            ...headers,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ verificationNote }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to approve payment.");
      }

      setMessage(data.message || "Payment approved successfully.");

      await fetchPendingPayments();
      await fetchFeeRecords();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleRejectPayment = async (paymentId) => {
    const remarks = window.prompt("Enter rejection reason:");

    if (remarks === null) return;

    if (!remarks.trim()) {
      setError("Please enter a rejection reason.");
      return;
    }

    try {
      setError("");
      setMessage("");

      const response = await fetch(
        `${API}/fees/payments/${paymentId}/reject`,
        {
          method: "PATCH",
          headers: {
            ...headers,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ remarks }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to reject payment.");
      }

      setMessage(data.message || "Payment rejected successfully.");

      await fetchPendingPayments();
      await fetchFeeRecords();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!selectedBatch) {
      setError("Please select a batch.");
      return;
    }

    if (
      totalAmount === "" ||
      !Number.isFinite(Number(totalAmount)) ||
      Number(totalAmount) <= 0
    ) {
      setError("Please enter a valid fee amount.");
      return;
    }

    if (feeCreationMode === "individual" && !selectedEnrollment) {
      setError("Please select a student.");
      return;
    }

    if (feeCreationMode === "batch" && eligibleStudents.length === 0) {
      setError("No active and approved students found in this batch.");
      return;
    }

    const selectedBatchInfo = batches.find(
      (batch) => batch._id === selectedBatch
    );

    if (feeCreationMode === "batch") {
      const remainingStudents = eligibleStudents.filter(
        (student) =>
          !excludedStudentIds.includes(String(student.studentId))
      );

      if (remainingStudents.length === 0) {
        setError("All eligible students are excluded from fee creation.");
        return;
      }
    }

    try {
      setLoading(true);

      const isBatchMode = feeCreationMode === "batch";

      const endpoint = isBatchMode
        ? `${API}/fees/records/batch`
        : `${API}/fees/records`;

      const requestBody = isBatchMode
        ? {
          batchId: selectedBatch,
          totalAmount: Number(totalAmount),
          description,
          dueDate: dueDate || null,
          excludeStudentIds,
        }
        : {
          batchEnrollment: selectedEnrollment,
          totalAmount: Number(totalAmount),
          description,
          dueDate: dueDate || null,
        };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to create fee record.");
      }

      if (isBatchMode) {
        setMessage(
          `Batch: ${selectedBatchInfo?.batchName || "Selected Batch"}. ${data.message || "Fee records created successfully."} Created: ${data.createdCount ?? 0}, Skipped: ${data.skippedCount ?? 0}.`
        );
      } else {
        setMessage("Fee record created successfully.");
      }

      await fetchFeeRecords();

      setSelectedEnrollment("");
      setTotalAmount("");
      setDescription("");
      setDueDate("");
      setExcludedStudentIds([]);
      setShowFeeForm(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (date) => {
    return date ? new Date(date).toLocaleDateString("en-IN") : "-";
  };

  return (
    <div className="admin-fees-container">
      <div className="fees-form-section">
      <div className="fees-header">
        <div className="fees-header-title">
          <h2>Fees Management</h2>
          <p>Manage student fees and payment records.</p>
        </div>

        <button
          type="button"
          className="toggle-fee-form-btn"
          onClick={() => setShowFeeForm(!showFeeForm)}
        >
          {showFeeForm ? "− Close Form" : "+ Create Fee Record"}
        </button>
      </div>

      {message && <div className="fees-success">{message}</div>}
      {error && <div className="fees-error">{error}</div>}

      {showFeeForm && (
        <form onSubmit={handleSubmit} className="admin-fees-form">
          <h3>Create Fee Record</h3>

          <div className="fee-creation-mode">
            <button
              type="button"
              className={
                feeCreationMode === "batch"
                  ? "fee-mode-btn active"
                  : "fee-mode-btn"
              }
              onClick={() => {
                setFeeCreationMode("batch");
                setSelectedEnrollment("");
                setExcludedStudentIds([]);
                setError("");
              }}
            >
              Batch-wise Fee
            </button>

            <button
              type="button"
              className={
                feeCreationMode === "individual"
                  ? "fee-mode-btn active"
                  : "fee-mode-btn"
              }
              onClick={() => {
                setFeeCreationMode("individual");
                setExcludedStudentIds([]);
                setError("");
              }}
            >
              Individual Student Fee
            </button>
          </div>

          <div className="form-group">
            <label>Select Batch</label>

            <select
              value={selectedBatch}
              onChange={(e) => handleBatchChange(e.target.value)}
              required
            >
              <option value="">Select Batch</option>

              {batches.map((batch) => (
                <option key={batch._id} value={batch._id}>
                  {batch.batchName} - {batch.danceStyle} ({batch.branch})
                </option>
              ))}
            </select>
          </div>

          {feeCreationMode === "individual" && (
            <div className="form-group">
              <label>Select Student</label>

              <select
                value={selectedEnrollment}
                onChange={(e) => setSelectedEnrollment(e.target.value)}
                disabled={!selectedBatch || loadingStudents || students.length === 0}
                required
              >
                <option value="">Select Student</option>

                {students.map((student) => (
                  <option
                    key={student.enrollmentId}
                    value={student.enrollmentId}
                  >
                    {student.name} ({student.studentNumber}) - {student.feeType}
                  </option>
                ))}
              </select>

              {loadingStudents && <small>Loading students...</small>}

              {selectedBatch &&
                !loadingStudents &&
                students.length === 0 && (
                  <small>No enrolled students found in this batch.</small>
                )}
            </div>
          )}

          {feeCreationMode === "batch" && selectedBatch && (
            <div className="form-group exclude-students-section">
              <label>Exclude Students (Fee Concession)</label>

              <p>
                Select students who have received a fee concession.
                They will be excluded from batch-wise fee creation.
              </p>

              {loadingStudents ? (
                <small>Loading students...</small>
              ) : eligibleStudents.length > 0 ? (
                <div className="exclude-students-list">
                  {eligibleStudents.map((student) => {
                    const studentId = String(student.studentId);

                    return (
                      <label
                        key={student.enrollmentId}
                        className="exclude-student-item"
                      >
                        <input
                          type="checkbox"
                          checked={excludedStudentIds.includes(studentId)}
                          onChange={() => handleExcludeStudent(studentId)}
                        />

                        <span>
                          {student.name} ({student.studentNumber})
                        </span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <small>
                  No active and approved students found in this batch.
                </small>
              )}

              <small>
                Selected for exclusion: {excludedStudentIds.length}
              </small>

              <small>
                Eligible students: {eligibleStudents.length}
              </small>
            </div>
          )}

          <div className="form-group">
            <label>Fee Amount (₹)</label>

            <input
              type="number"
              min="1"
              step="0.01"
              value={totalAmount}
              onChange={(e) => setTotalAmount(e.target.value)}
              placeholder="Enter fee amount"
              required
            />
          </div>

          <div className="form-group">
            <label>Fee Description</label>

            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Monthly Fee, Examination Fee"
            />
          </div>

          <div className="form-group">
            <label>Due Date</label>

            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          <button type="submit" disabled={loading || loadingStudents}>
            {loading
              ? "Creating..."
              : feeCreationMode === "batch"
                ? "Create Fee for Batch"
                : "Create Fee Record"}
          </button>
        </form>
      )}
      </div>

      <div className="admin-fee-records">
        <h3>Pending Payment Requests</h3>

        <div className="fee-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Payment Type</th>
                <th>Amount</th>
                <th>Payment Mode</th>
                <th>Transaction ID</th>
                <th>Payment Date</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {pendingPayments.length > 0 ? (
                pendingPayments.map((payment) => (
                  <tr key={payment._id}>
                    <td>{payment.student?.name || "-"}</td>

                    <td>
                      {payment.paymentType}
                      {payment.paymentType === "Other" &&
                        payment.description && (
                          <small> ({payment.description})</small>
                        )}
                    </td>

                    <td>₹{payment.amount}</td>
                    <td>{payment.paymentMode}</td>
                    <td>{payment.transactionId || "-"}</td>
                    <td>{formatDate(payment.paymentDate)}</td>

                    <td>
                      <div className="payment-action-buttons">
                        <button
                          type="button"
                          className="approve-payment-btn"
                          onClick={() => handleApprovePayment(payment._id)}
                        >
                          Approve
                        </button>

                        <button
                          type="button"
                          className="reject-payment-btn"
                          onClick={() => handleRejectPayment(payment._id)}
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7">No pending payment requests.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="admin-fee-records">
        <h3>All Fee Records</h3>

        <div className="fee-table-wrapper">
          <table>
            <thead>
              <tr>
                <th>Student Name</th>
                <th>Batch</th>
                <th>Total Fee</th>
                <th>Paid Amount</th>
                <th>Pending Amount</th>
                <th>Due Date</th>
                <th>Status</th>
              </tr>
            </thead>

            <tbody>
              {feeRecords.length > 0 ? (
                feeRecords.map((record) => (
                  <tr key={record._id}>
                    <td>{record.student?.name || "-"}</td>
                    <td>{record.batch?.batchName || "-"}</td>
                    <td>₹{record.totalAmount}</td>
                    <td>₹{record.paidAmount}</td>
                    <td>₹{record.balanceAmount}</td>
                    <td>{formatDate(record.dueDate)}</td>

                    <td>
                      <span
                        className={`fee-status ${record.status?.toLowerCase()}`}
                      >
                        {record.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7">No fee records found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminFeesManagement;
