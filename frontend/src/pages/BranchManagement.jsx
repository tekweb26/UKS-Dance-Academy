
import React, { useEffect, useState } from "react";
import "./BranchManagement.css";

const API = "/api";

const BranchManagement = () => {
    const [branches, setBranches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingBranchId, setEditingBranchId] = useState(null);

    const [branchForm, setBranchForm] = useState({
        branch_name: "",
        address: "",
        phone: "",
        status: "Active",
    });

    const fetchBranches = async () => {
        try {
            const token = localStorage.getItem("token");

            const response = await fetch(`${API}/branches`, {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();

            if (response.ok) {
                setBranches(data.branches || []);
            } else {
                alert(data.message || "Unable to fetch branches");
            }
        } catch (error) {
            console.error("Fetch branches error:", error);
            alert("Server connection failed");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBranches();
    }, []);

    const resetForm = () => {
        setBranchForm({
            branch_name: "",
            address: "",
            phone: "",
            status: "Active",
        });

        setEditingBranchId(null);
        setShowForm(false);
    };

    const handleSaveBranch = async () => {
        if (
            !branchForm.branch_name.trim() ||
            !branchForm.address.trim() ||
            !branchForm.phone.trim()
        ) {
            alert("Please fill all branch details.");
            return;
        }

        if (!/^[6-9]\d{9}$/.test(branchForm.phone)) {
            alert("Please enter a valid 10-digit mobile number.");
            return;
        }

        try {
            const token = localStorage.getItem("token");

            const url = editingBranchId
                ? `${API}/branches/${editingBranchId}`
                : `${API}/branches`;

            const response = await fetch(url, {
                method: editingBranchId ? "PUT" : "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(branchForm),
            });

            const data = await response.json();

            if (!response.ok) {
                alert(data.message || "Unable to save branch");
                return;
            }

            alert(data.message || "Branch saved successfully");

            resetForm();
            fetchBranches();
        } catch (error) {
            console.error("Save branch error:", error);
            alert("Server connection failed");
        }
    };

    const handleEditBranch = (branch) => {
        setEditingBranchId(branch.id);

        setBranchForm({
            branch_name: branch.branch_name || "",
            address: branch.address || "",
            phone: branch.phone || "",
            status: branch.status || "Active",
        });

        setShowForm(true);
    };

    // Activate / Deactivate Branch
    const handleToggleStatus = async (branch) => {
        const newStatus =
            branch.status === "Active" ? "Inactive" : "Active";

        const confirmChange = window.confirm(
            `Are you sure you want to ${newStatus === "Active" ? "activate" : "deactivate"} this branch?`
        );

        if (!confirmChange) return;

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API}/branches/${branch.id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        branch_name: branch.branch_name,
                        address: branch.address,
                        phone: branch.phone,
                        status: newStatus,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                alert(data.message || "Unable to update branch status");
                return;
            }

            alert(data.message || `Branch ${newStatus} successfully`);
            fetchBranches();
        } catch (error) {
            console.error("Branch status error:", error);
            alert("Server connection failed");
        }
    };

    const handleDeleteBranch = async (id) => {
        const confirmDelete = window.confirm(
            "Are you sure you want to delete this branch?"
        );

        if (!confirmDelete) return;

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(`${API}/branches/${id}`, {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();

            if (!response.ok) {
                alert(data.message || "Unable to delete branch");
                return;
            }

            alert(data.message || "Branch deleted successfully");
            fetchBranches();
        } catch (error) {
            console.error("Delete branch error:", error);
            alert("Server connection failed");
        }
    };

    return (
        <div className="branch-management-page">
            <div className="branch-management-header">
                <h2>Branch Management</h2>

                <button
                    className="add-branch-btn"
                    onClick={() => {
                        resetForm();
                        setShowForm(true);
                    }}
                >
                    + Add Branch
                </button>
            </div>

            {showForm && (
                <div className="branch-form-overlay">
                    <div className="branch-form">
                        <h2>
                            {editingBranchId ? "Edit Branch" : "Add New Branch"}
                        </h2>

                        <input
                            type="text"
                            placeholder="Branch Name"
                            value={branchForm.branch_name}
                            onChange={(e) =>
                                setBranchForm({
                                    ...branchForm,
                                    branch_name: e.target.value,
                                })
                            }
                            required
                        />

                        <textarea
                            placeholder="Branch Address"
                            value={branchForm.address}
                            onChange={(e) =>
                                setBranchForm({
                                    ...branchForm,
                                    address: e.target.value,
                                })
                            }
                            required
                        />

                        <input
                            type="tel"
                            placeholder="Phone Number"
                            maxLength="10"
                            value={branchForm.phone}
                            onChange={(e) =>
                                setBranchForm({
                                    ...branchForm,
                                    phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                                })
                            }
                            required
                        />

                        <div className="branch-form-actions">
                            <button type="button" onClick={resetForm}>
                                Cancel
                            </button>

                            <button type="button" onClick={handleSaveBranch}>
                                {editingBranchId ? "Update Branch" : "Save Branch"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="branch-table-container">
                <table className="branch-table">
                    <thead>
                        <tr>
                            <th>Branch Name</th>
                            <th>Address</th>
                            <th>Phone Number</th>
                            <th>Status</th>
                            <th>Action</th>
                        </tr>
                    </thead>

                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="5">Loading branches...</td>
                            </tr>
                        ) : branches.length === 0 ? (
                            <tr>
                                <td colSpan="5">No branches found</td>
                            </tr>
                        ) : (
                            branches.map((branch) => (
                                <tr key={branch.id}>
                                    <td>{branch.branch_name}</td>
                                    <td>{branch.address}</td>
                                    <td>{branch.phone}</td>

                                    <td>
                                        <span
                                            className={`branch-status ${
                                                branch.status === "Active"
                                                    ? "status-active"
                                                    : "status-inactive"
                                            }`}
                                        >
                                            {branch.status || "Active"}
                                        </span>
                                    </td>

                                    <td>
                                        <div className="branch-action-buttons">
                                            <button
                                                className="edit-branch-btn"
                                                onClick={() => handleEditBranch(branch)}
                                            >
                                                Edit
                                            </button>

                                            <button
                                                className={
                                                    branch.status === "Active"
                                                        ? "deactivate-branch-btn"
                                                        : "activate-branch-btn"
                                                }
                                                onClick={() => handleToggleStatus(branch)}
                                            >
                                                {branch.status === "Active"
                                                    ? "Deactivate"
                                                    : "Activate"}
                                            </button>

                                            <button
                                                className="delete-branch-btn"
                                                onClick={() => handleDeleteBranch(branch.id)}
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default BranchManagement;
