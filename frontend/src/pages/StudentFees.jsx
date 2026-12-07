
import { useEffect, useState } from "react";
import "./StudentFees.css";

const API = `${import.meta.env.BACKEND_API_URL}/api`;

export default function StudentFees() {
    const [feeRecords, setFeeRecords] = useState([]);
    const [payments, setPayments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [selectedRecord, setSelectedRecord] = useState("");
    const [paymentType, setPaymentType] = useState("Monthly");
    const [description, setDescription] = useState("");
    const [amount, setAmount] = useState("");
    const [paymentMode, setPaymentMode] = useState("Cash");
    const [transactionId, setTransactionId] = useState("");
    const [remarks, setRemarks] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [showPaymentForm, setShowPaymentForm] = useState(false);

    const token = localStorage.getItem("token");

    const fetchData = async () => {
        try {
            setLoading(true);
            setError("");

            const [recordsResponse, paymentsResponse] = await Promise.all([
                fetch(`${API}/fees/my-records`, {
                    headers: { Authorization: `Bearer ${token}` },
                }),
                fetch(`${API}/fees/payments/my-history`, {
                    headers: { Authorization: `Bearer ${token}` },
                }),
            ]);

            const recordsData = await recordsResponse.json();
            const paymentsData = await paymentsResponse.json();

            if (!recordsResponse.ok) {
                throw new Error(recordsData.message || "Failed to fetch fees.");
            }

            if (!paymentsResponse.ok) {
                throw new Error(paymentsData.message || "Failed to fetch payments.");
            }

            setFeeRecords(recordsData);
            setPayments(paymentsData);

            if (recordsData.length > 0 && !selectedRecord) {
                setSelectedRecord(recordsData[0]._id);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const currentRecord = feeRecords.find(
        (record) => record._id === selectedRecord
    );

    const totalFees = feeRecords.reduce(
        (sum, record) => sum + Number(record.totalAmount || 0),
        0
    );

    const paidFees = feeRecords.reduce(
        (sum, record) => sum + Number(record.paidAmount || 0),
        0
    );

    const pendingFees = feeRecords.reduce(
        (sum, record) => sum + Number(record.balanceAmount || 0),
        0
    );

    const reservedAmount = Number(currentRecord?.reservedAmount || 0);

    const availableAmount = Math.max(
        0,
        Number(currentRecord?.balanceAmount || 0) - reservedAmount
    );

    const handlePaymentRequest = async (e) => {
        e.preventDefault();

        setError("");
        setSuccess("");

        if (!selectedRecord) {
            setError("Please select a fee record.");
            return;
        }

        if (paymentType === "Other" && !description.trim()) {
            setError("Please enter payment description.");
            return;
        }

        if (
            (paymentMode === "UPI" || paymentMode === "Bank Transfer") &&
            !transactionId.trim()
        ) {
            setError("Transaction ID is required.");
            return;
        }

        if (!amount || Number(amount) <= 0) {
            setError("Please enter a valid amount.");
            return;
        }

        if (Number(amount) > availableAmount) {
            setError(`Available amount is ₹${availableAmount}.`);
            return;
        }

        try {
            setSubmitting(true);

            const response = await fetch(`${API}/fees/payments/request`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    feeRecordId: selectedRecord,
                    paymentType,
                    description,
                    amount: Number(amount),
                    paymentMode,
                    transactionId,
                    remarks,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Payment request failed.");
            }

            setSuccess(data.message);
            setAmount("");
            setDescription("");
            setTransactionId("");
            setRemarks("");

            await fetchData();
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return <div className="fees-loading">Loading Fees Management...</div>;
    }

    return (
        <div className="student-fees-page">
            <section className="fees-summary">
                <div className="fees-summary-card">
                    <span>Total Fees</span>
                    <h2>₹{totalFees.toLocaleString("en-IN")}</h2>
                </div>

                <div className="fees-summary-card">
                    <span>Paid Amount</span>
                    <h2>₹{paidFees.toLocaleString("en-IN")}</h2>
                </div>

                <div className="fees-summary-card">
                    <span>Pending Balance</span>
                    <h2>₹{pendingFees.toLocaleString("en-IN")}</h2>
                </div>
            </section>

            {error && <div className="fees-error">{error}</div>}
            {success && <div className="fees-success">{success}</div>}

            <section className="fees-section">
                <h2>My Fee Records</h2>

                {feeRecords.length === 0 ? (
                    <p>No fee records available yet.</p>
                ) : (
                    <div className="fees-table-wrapper">
                        <table className="fees-table">
                            <thead>
                                <tr>
                                    <th>Batch</th>
                                    <th>Total Fees</th>
                                    <th>Paid</th>
                                    <th>Balance</th>
                                    <th>Reserved</th>
                                    <th>Status</th>
                                </tr>
                            </thead>

                            <tbody>
                                {feeRecords.map((record) => (
                                    <tr key={record._id}>
                                        <td>{record.batch?.batchName || "—"}</td>
                                        <td>₹{record.totalAmount}</td>
                                        <td>₹{record.paidAmount}</td>
                                        <td>₹{record.balanceAmount}</td>
                                        <td>₹{record.reservedAmount || 0}</td>
                                        <td>{record.status}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>


            <section className="fees-section">
                <div className="payment-form-container">
                    <div className="payment-form-header">
                        <h2>Submit Payment Request</h2>

                        {feeRecords.length > 0 && (
                            <button
                                type="button"
                                className="payment-form-toggle"
                                onClick={() => setShowPaymentForm((prev) => !prev)}
                            >
                                {showPaymentForm ? "− Close Form" : "+ Request Payment"}
                            </button>
                        )}
                    </div>

                    {feeRecords.length === 0 ? (
                        <p>Payment request is unavailable because no fee record exists.</p>
                    ) : (
                        showPaymentForm && (
                            <form
                                className="fees-payment-form"
                                onSubmit={handlePaymentRequest}
                            >
                                {showPaymentForm && (
                                    <form
                                        className="fees-payment-form"
                                        onSubmit={handlePaymentRequest}
                                    >
                                        <label>Select Fee Record</label>
                                        <select
                                            value={selectedRecord}
                                            onChange={(e) => setSelectedRecord(e.target.value)}
                                            required
                                        >
                                            {feeRecords.map((record) => (
                                                <option key={record._id} value={record._id}>
                                                    {record.batch?.batchName || "Fee Record"} — Balance ₹{record.balanceAmount}
                                                </option>
                                            ))}
                                        </select>

                                        <p className="available-balance">
                                            Available Balance: ₹{availableAmount}
                                        </p>

                                        <label>Payment Type</label>
                                        <select
                                            value={paymentType}
                                            onChange={(e) => setPaymentType(e.target.value)}
                                            required
                                        >
                                            <option value="Monthly">Monthly Fee</option>
                                            <option value="Quarterly">Quarterly Fee</option>
                                            <option value="Registration">Registration Fee</option>
                                            <option value="Examination">Examination Fee</option>
                                            <option value="Other">Other</option>
                                        </select>

                                        {paymentType === "Other" && (
                                            <>
                                                <label>Description</label>
                                                <input
                                                    type="text"
                                                    maxLength={300}
                                                    value={description}
                                                    onChange={(e) => setDescription(e.target.value)}
                                                    placeholder="e.g. Pending fees"
                                                    required
                                                />
                                            </>
                                        )}

                                        <label>Payment Amount (₹)</label>
                                        <input
                                            type="number"
                                            min="1"
                                            max={availableAmount}
                                            step="0.01"
                                            value={amount}
                                            onChange={(e) => setAmount(e.target.value)}
                                            placeholder="Enter full or partial amount"
                                            required
                                        />

                                        <label>Payment Mode</label>
                                        <select
                                            value={paymentMode}
                                            onChange={(e) => {
                                                setPaymentMode(e.target.value);
                                                setTransactionId("");
                                            }}
                                            required
                                        >
                                            <option value="Cash">Cash</option>
                                            <option value="UPI">UPI</option>
                                            <option value="Bank Transfer">Bank Transfer</option>
                                            <option value="Razorpay" disabled>
                                                Razorpay (Coming Soon)
                                            </option>
                                        </select>

                                        {(paymentMode === "UPI" || paymentMode === "Bank Transfer") && (
                                            <>
                                                <label>Transaction ID</label>
                                                <input
                                                    type="text"
                                                    value={transactionId}
                                                    onChange={(e) => setTransactionId(e.target.value)}
                                                    placeholder="Enter Transaction ID"
                                                    required
                                                />
                                            </>
                                        )}

                                        <label>Remarks (Optional)</label>
                                        <textarea
                                            value={remarks}
                                            onChange={(e) => setRemarks(e.target.value)}
                                            placeholder="Enter remarks"
                                            rows="3"
                                        />

                                        <button
                                            type="submit"
                                            disabled={submitting || availableAmount <= 0}
                                        >
                                            {submitting ? "Submitting..." : "Submit Payment Request"}
                                        </button>

                                        <p className="payment-note">
                                            Payment request will remain Pending until Admin verifies it.
                                        </p>
                                    </form>
                                )}
                            </form>
                        )
                    )}
                </div>
            </section>


            <section className="fees-section">
                <h2>Payment History</h2>

                {payments.length === 0 ? (
                    <p>No payment history available.</p>
                ) : (
                    <div className="fees-table-wrapper">
                        <table className="fees-table">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Payment Type</th>
                                    <th>Amount</th>
                                    <th>Mode</th>
                                    <th>Transaction ID</th>
                                    <th>Status</th>
                                    <th>Admin Note</th>
                                </tr>
                            </thead>

                            <tbody>
                                {payments.map((payment) => (
                                    <tr key={payment._id}>
                                        <td>
                                            {new Date(payment.paymentDate).toLocaleDateString("en-IN")}
                                        </td>
                                        <td>
                                            {payment.paymentType === "Other"
                                                ? payment.description
                                                : payment.paymentType}
                                        </td>
                                        <td>₹{payment.amount}</td>
                                        <td>{payment.paymentMode}</td>
                                        <td>{payment.transactionId || "—"}</td>
                                        <td>{payment.status}</td>
                                        <td>
                                            {payment.verificationNote || payment.remarks || "—"}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
        </div>
    );
}
