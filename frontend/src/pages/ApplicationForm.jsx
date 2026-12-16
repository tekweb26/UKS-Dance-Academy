
import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import "./ApplicationForm.css";

const initialForm = {
  fullName: "",
  dob: "",
  email: "",
  maritalStatus: "Single",
  phone: "",
  fatherName: "",
  motherName: "",
  permanentAddress: "",
  currentAddress: "",
  program: "",
  batchName: "",
  danceStyle: "",
  examYear: "",
  branch: "",
  feeType: "",
  description: "",
  termsAccepted: false,
};


export default function ApplicationForm() {
  const navigate = useNavigate();
  const location = useLocation();

  // Admin or Student role
  const loggedInUser = JSON.parse(
    localStorage.getItem("user") || "null"
  );

  const isAdmin = loggedInUser?.role === "admin";

  const [form, setForm] = useState(initialForm);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [availableBatches, setAvailableBatches] = useState([]);
  const [batchesLoading, setBatchesLoading] = useState(false);
  const [branches, setBranches] = useState([]);
  const [branchLoading, setBranchLoading] = useState(false);
  const editMode = Boolean(
    isAdmin &&
    location.state?.editMode &&
    location.state?.applicationId
  );

  const applicationId = location.state?.applicationId;


  const [applicationStatus, setApplicationStatus] = useState("");
  useEffect(() => {
    const fetchBatches = async () => {
      if (!form.danceStyle) {
        setAvailableBatches([]);
        return;
      }

      try {
        setBatchesLoading(true);

        const token = localStorage.getItem("token");

        const response = await axios.get(
          "/api/batches/available",
          {
            params: { danceStyle: form.danceStyle },
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        setAvailableBatches(response.data.batches || []);
      } catch (error) {
        console.error("Fetch batches error:", error);
        setAvailableBatches([]);
      } finally {
        setBatchesLoading(false);
      }
    };

    fetchBatches();
  }, [form.danceStyle]);

  useEffect(() => {
    const fetchBranches = async () => {
      try {
        setBranchLoading(true);

        const token = localStorage.getItem("token");

        const response = await axios.get("/api/branches", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const branchData = response.data.branches || [];

        setBranches(
          branchData.filter(
            (branch) => branch.status !== "Inactive"
          )
        );
      } catch (error) {
        console.error("Error fetching branches:", error);
        setBranches([]);
      } finally {
        setBranchLoading(false);
      }
    };

    fetchBranches();
  }, []);

  useEffect(() => {
    if (!editMode || !applicationId) return;

    const fetchApplication = async () => {
      try {
        setLoading(true);
        setError("");

        const token = localStorage.getItem("token");

        const response = await axios.get(
          `/api/admin/applications/${applicationId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const app = response.data.application;

        setForm({
          fullName: app.fullName || "",
          dob: app.dob ? app.dob.slice(0, 10) : "",
          email: app.email || "",
          maritalStatus: app.maritalStatus || "Single",
          phone: app.phone || "",
          fatherName: app.fatherName || "",
          motherName: app.motherName || "",
          permanentAddress: app.permanentAddress || "",
          currentAddress: app.currentAddress || "",
          program: app.program || app.danceStyle || "",
          batchName: app.batchName || "",
          danceStyle: app.danceStyle || "",
          examYear: app.examYear || "",
          branch: app.branch || "",
          feeType: app.feeType || "Monthly",
          description: app.description || "",
          termsAccepted: app.termsAccepted === true,
        });


        setApplicationStatus(app.applicationStatus || "");

      } catch (err) {
        console.error("Fetch application error:", err);

        setError(
          err.response?.data?.message ||
          "Failed to load application details."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchApplication();
  }, [editMode, applicationId]);

  function handleChange(e) {
    const { name, value, type, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,

      ...(name === "danceStyle"
        ? {
          batchName: "",
          program: value,
        }
        : {}),
    }));
  }

  // Today's date in local timezone
  const getTodayDate = () => {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  };

  // Calculate student age
  const calculateAge = (dob) => {
    if (!dob) return 0;

    const birthDate = new Date(`${dob}T00:00:00`);
    const today = new Date();

    let age = today.getFullYear() - birthDate.getFullYear();

    const monthDifference =
      today.getMonth() - birthDate.getMonth();

    if (
      monthDifference < 0 ||
      (monthDifference === 0 &&
        today.getDate() < birthDate.getDate())
    ) {
      age--;
    }

    return age;
  };
  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");
    // Date of Birth Validation
    if (!form.dob) {
      setError("Please select Date of Birth.");
      return;
    }

    const selectedDate = new Date(`${form.dob}T00:00:00`);
    const today = new Date();

    if (selectedDate > today) {
      setError("Future Date of Birth is not allowed.");
      return;
    }

    const studentAge = calculateAge(form.dob);

    if (studentAge < 3) {
      setError("Student must be at least 3 years old.");
      return;
    }
    // Required documents only during new application


    // Edit mode: require documents only if they do not already exist

    if (!form.termsAccepted) {
      setError("Please accept the Terms and Conditions.");
      return;
    }

    const phoneDigits = form.phone.replace(/\D/g, "");

    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    // Password required only when admin creates a new student
    if (isAdmin && !editMode) {
      if (password.length < 8) {
        setError("Password must contain at least 8 characters.");
        return;
      }

      if (password !== confirmPassword) {
        setError("Password and Confirm Password do not match.");
        return;
      }
    }

    const data = {
      ...form,
    };



    setLoading(true);

    try {
      const token = localStorage.getItem("token");

      let response;

      if (editMode) {
        response = await axios.put(
          `/api/admin/applications/${applicationId}`,
          data,
          {
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        );
      } else {
        const endpoint = isAdmin
          ? "/api/admin/students"
          : "/api/applications";

        if (isAdmin) {
          data.password = password;
        }

        response = await axios.post(endpoint, data, {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });
      }

      setSuccess(
        response.data.message ||
        (editMode
          ? "Application updated successfully."
          : isAdmin
            ? "Student added successfully."
            : "Application submitted successfully.")
      );

      setTimeout(() => {
        navigate(
          location.state?.from ||
          (isAdmin ? "/admin-dashboard" : "/user-dashboard")
        );
      }, 1200);

    } catch (err) {
      console.error("Application submit error:", err);

      setError(
        err.response?.data?.message ||
        "Application submission failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="application-page">
      <div className="application-container">
        <header className="application-header">
          <span className="application-badge">UKS STUDENT PORTAL</span>
          <h1>Student Application Form</h1>
          <p>Fill in your details carefully before submitting.</p>
        </header>

        {/* Error / Success Alert */}
        {(error || success) && (
          <div
            className={`application-alert ${error ? "error-alert" : "success-alert"
              }`}
            role="alert"
          >
            <span>{error || success}</span>

            <button
              type="button"
              className="alert-ok-button"
              onClick={() => {
                setError("");
                setSuccess("");
              }}
            >
              OK
            </button>
          </div>
        )}
        <form className="application-form" onSubmit={handleSubmit}>
          <section className="form-section">
            <h2>1. Personal Details</h2>

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="fullName">Student Full Name *</label>
                <input id="fullName" name="fullName" value={form.fullName} onChange={handleChange} maxLength={100} required />
              </div>

              <div className="form-field">
                <label htmlFor="dob">Date of Birth *</label>
                <input id="dob" name="dob" type="date" max={getTodayDate()} value={form.dob} onChange={handleChange} required />
              </div>

              <div className="form-field">
                <label htmlFor="email">Email Address *</label>
                <input id="email" name="email" type="email" value={form.email} onChange={handleChange} maxLength={254} required />
              </div>
              {isAdmin && !editMode && (
                <>
                  <div className="form-field">
                    <label htmlFor="password">Password *</label>
                    <input
                      id="password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      minLength={8}
                      required
                    />
                    <small>Minimum 8 characters.</small>
                  </div>

                  <div className="form-field">
                    <label htmlFor="confirmPassword">Confirm Password *</label>
                    <input
                      id="confirmPassword"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      minLength={8}
                      required
                    />
                  </div>
                </>
              )}
              <div className="form-field">
                <label htmlFor="maritalStatus">Marital Status *</label>
                <select id="maritalStatus" name="maritalStatus" value={form.maritalStatus} onChange={handleChange} required>
                  <option value="Single">Single</option>
                  <option value="Married">Married</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="phone">Phone Number *</label>
                <input id="phone" name="phone" type="tel" inputMode="numeric" placeholder="10-digit mobile number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} pattern="[6-9][0-9]{9}" maxLength={10} required />
              </div>
            </div>
          </section>

          <section className="form-section">
            <h2>2. Family Details</h2>
            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="fatherName">Father's Name *</label>
                <input id="fatherName" name="fatherName" value={form.fatherName} onChange={handleChange} maxLength={100} required />
              </div>

              <div className="form-field">
                <label htmlFor="motherName">Mother's Name *</label>
                <input id="motherName" name="motherName" value={form.motherName} onChange={handleChange} maxLength={100} required />
              </div>
            </div>
          </section>

          <section className="form-section">
            <h2>3. Address Details</h2>
            <div className="form-grid">
              <div className="form-field full-width">
                <label htmlFor="permanentAddress">Permanent Address *</label>
                <textarea id="permanentAddress" name="permanentAddress" rows={3} value={form.permanentAddress} onChange={handleChange} maxLength={1000} required />
              </div>

              <div className="form-field full-width">
                <label htmlFor="currentAddress">Current Address *</label>
                <textarea id="currentAddress" name="currentAddress" rows={3} value={form.currentAddress} onChange={handleChange} maxLength={1000} required />
              </div>
            </div>
          </section>


          <section className="form-section">
            <h2>4. Course Details</h2>

            <div className="form-grid course-selection-grid">

              {/* 1. Dance Style */}
              <div className="form-field">
                <label htmlFor="danceStyle">Select Dance Style *</label>
                <select
                  id="danceStyle"
                  name="danceStyle"
                  value={form.danceStyle}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Dance Style</option>
                  <option value="Kathak">Kathak</option>
                  <option value="Bharatanatyam">Bharatanatyam</option>
                  <option value="Odissi">Odissi</option>
                </select>
              </div>

              {/* 2. Batch */}
              <div className="form-field">
                <label htmlFor="batchName">Batch *</label>

                <select
                  id="batchName"
                  name="batchName"
                  value={form.batchName}
                  onChange={handleChange}
                  required
                  disabled={!form.danceStyle || batchesLoading}
                >
                  <option value="">
                    {batchesLoading
                      ? "Loading Batches..."
                      : "Select Batch"}
                  </option>

                  {availableBatches.map((batch) => (
                    <option key={batch._id} value={batch.batchName}>
                      {batch.batchName}
                    </option>
                  ))}
                </select>

                {!batchesLoading &&
                  form.danceStyle &&
                  availableBatches.length === 0 && (
                    <small>No active batches available for this dance style.</small>
                  )}
              </div>

              {/* 3. Exam Name */}
              <div className="form-field">
                <label htmlFor="examYear">Exam Name *</label>
                <select
                  id="examYear"
                  name="examYear"
                  value={form.examYear}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Exam Name</option>
                  <option value="Prarambhik">Prarambhik</option>
                  <option value="Praveshika Pratham">Praveshika Pratham</option>
                  <option value="Praveshika Purna">Praveshika Purna</option>
                  <option value="Madhyama Pratham">Madhyama Pratham</option>
                  <option value="Madhyama Purna">Madhyama Purna</option>
                  <option value="Visharad Pratham">Visharad Pratham</option>
                  <option value="Visharad Purna">Visharad Purna</option>
                </select>
              </div>

              {/* 4. Branch */}
              <div className="form-group">
                <label htmlFor="branch">Branch *</label>

                <select
                  id="branch"
                  name="branch"
                  value={form.branch}
                  onChange={handleChange}
                  required
                  disabled={branchLoading}
                >
                  <option value="">
                    {branchLoading ? "Loading branches..." : "Select Branch"}
                  </option>

                  {branches.map((branch) => (
                    <option
                      key={branch.id || branch._id}
                      value={branch.branch_name}
                    >
                      {branch.branch_name}
                    </option>
                  ))}
                </select>
              </div>
              {/* 5. Fee Type */}
              <div className="form-field">
                <label htmlFor="feeType">Fee Type *</label>

                <select
                  id="feeType"
                  name="feeType"
                  value={form.feeType}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Fee Type</option>
                  <option value="Monthly">Monthly</option>
                  <option value="Quarterly">Quarterly</option>
                </select>
              </div>
            </div>
          </section>



          <section className="form-section">
            <h2>5. Additional Information</h2>
            <div className="form-field">
              <label htmlFor="description">Description</label>
              <textarea id="description" name="description" rows={4} placeholder="Enter additional information (optional)" value={form.description} onChange={handleChange} maxLength={2000} />
            </div>

            <label className="terms-label">
              <input type="checkbox" name="termsAccepted" checked={form.termsAccepted} onChange={handleChange} required />
              <span>I confirm that the information provided is correct and I accept the Terms and Conditions. *</span>
            </label>
          </section>

          <div className="application-actions">
            <button
              type="button"
              className="cancel-button"
              onClick={() =>
                navigate(
                  location.state?.from ||
                  (isAdmin ? "/admin-dashboard" : "/user-dashboard")
                )
              }
            >
              Cancel
            </button>

            <button
              type="submit"
              className="submit-button"
              disabled={loading}
            >
              {loading
                ? editMode
                  ? "Updating..."
                  : "Submitting..."
                : editMode
                  ? "Update Application"
                  : isAdmin
                    ? "Add Student"
                    : "Submit Application"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
