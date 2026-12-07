import React, { useEffect, useState } from "react";
import "./BranchManagement.css";

const BranchManagement = () => {
    const [branches, setBranches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [editingBranchId, setEditingBranchId] = useState(null);

    const [branchForm, setBranchForm] = useState({
        branch_name: "",
        address: "",
        phone: "",
    });

    const fetchBranches = async () => {
        try {
            const token = localStorage.getItem("token");

            const response = await fetch("http://localhost:5000/api/branches", {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const data = await response.json();

            if (response.ok) {
                setBranches(data.branches || []);
            }
        } catch (error) {
            console.error("Fetch branches error:", error);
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
        });
        setEditingBranchId(null);
        setShowForm(false);
    };

    const handleSaveBranch = async () => {
        try {
            const token = localStorage.getItem("token");

            const url = editingBranchId
                ? `http://localhost:5000/api/branches/${editingBranchId}`
                : "http://localhost:5000/api/branches";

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

            alert(data.message);
            resetForm();
            fetchBranches();
        } catch (error) {
            alert("Server connection failed");
        }
    };

    const handleEditBranch = (branch) => {
        setEditingBranchId(branch.id);

        setBranchForm({
            branch_name: branch.branch_name || "",
            address: branch.address || "",
            phone: branch.phone || "",
        });

        setShowForm(true);
    };

    const handleDeleteBranch = async (id) => {
        const confirmDelete = window.confirm(
            "Are you sure you want to delete this branch?"
        );

        if (!confirmDelete) return;

        try {
            const token = localStorage.getItem("token");

            const response = await fetch(
                `http://localhost:5000/api/branches/${id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                alert(data.message || "Unable to delete branch");
                return;
            }

            alert(data.message);
            fetchBranches();
        } catch (error) {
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
                                    phone: e.target.value,
                                })
                            }
                            required
                        />

                        <div className="branch-form-actions">
                            <button onClick={resetForm}>
                                Cancel
                            </button>

                            <button onClick={handleSaveBranch}>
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
                            <th>Action</th>
                        </tr>
                    </thead>

                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan="4">Loading branches...</td>
                            </tr>
                        ) : branches.length === 0 ? (
                            <tr>
                                <td colSpan="4">No branches found</td>
                            </tr>
                        ) : (
                            branches.map((branch) => (
                                <tr key={branch.id}>
                                    <td>{branch.branch_name}</td>
                                    <td>{branch.address}</td>
                                    <td>{branch.phone}</td>
                                    <td>
                                        <button
                                            className="edit-branch-btn"
                                            onClick={() => handleEditBranch(branch)}
                                        >
                                            Edit
                                        </button>

                                        <button
                                            className="delete-branch-btn"
                                            onClick={() => handleDeleteBranch(branch.id)}
                                        >
                                            Delete
                                        </button>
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