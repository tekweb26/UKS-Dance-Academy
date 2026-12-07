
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
  const [photo, setPhoto] = useState(null);
  const [birthCertificate, setBirthCertificate] = useState(null);
  const [marriageCertificate, setMarriageCertificate] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [availableBatches, setAvailableBatches] = useState([]);
  const [batchesLoading, setBatchesLoading] = useState(false);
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
          "http://localhost:5000/api/batches/available",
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

  function handleChange(e) {
    const { name, value, type, checked } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,

      ...(name === "danceStyle" ? { batchName: "" } : {}),
    }));
  }


  function handlePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image.");
      event.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError("Photo size must be 2 MB or less.");
      event.target.value = "";
      return;
    }

    setError("");
    setPhoto(file);
  }

  function handlePdf(event, setFile) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (
      file.type !== "application/pdf" ||
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setError("Please select a PDF document only.");
      event.target.value = "";
      return;
    }

    if (file.size > 500 * 1024) {
      setError("PDF file size must not exceed 500 KB.");
      event.target.value = "";
      return;
    }

    setError("");
    setFile(file);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!photo || !birthCertificate) {
      setError("Please upload your photo and birth certificate.");
      return;
    }

    if (
      form.maritalStatus === "Married" &&
      !marriageCertificate
    ) {
      setError("Marriage certificate is required for married students.");
      return;
    }

    if (!form.termsAccepted) {
      setError("Please accept the Terms and Conditions.");
      return;
    }

    const phoneDigits = form.phone.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (isAdmin) {
      if (password.length < 8) {
        setError("Password must contain at least 8 characters.");
        return;
      }

      if (password !== confirmPassword) {
        setError("Password and Confirm Password do not match.");
        return;
      }
    }

    const data = new FormData();

    Object.entries(form).forEach(([key, value]) => {
      data.append(key, String(value));
    });

    data.append("photo", photo);
    data.append("birthCertificate", birthCertificate);

    if (form.maritalStatus === "Married" && marriageCertificate) {
      data.append("marriageCertificate", marriageCertificate);
    }

    setLoading(true);

    try {
      const token = localStorage.getItem("token");

      const endpoint = isAdmin
        ? "http://localhost:5000/api/admin/students"
        : "http://localhost:5000/api/application";

      if (isAdmin) {
        data.append("password", password);
      }

      const response = await axios.post(endpoint, data, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setSuccess(
        response.data.message ||
        (isAdmin
          ? "Student added successfully."
          : "Application submitted successfully.")
      );

      setTimeout(() => {
        navigate(isAdmin ? "/admin-dashboard" : "/user-dashboard");
      }, 1200);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Application submission failed. Please check the backend server."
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

        {error && <div className="application-error" role="alert">{error}</div>}
        {success && <div className="application-success" role="status">{success}</div>}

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
                <input id="dob" name="dob" type="date" max={new Date().toISOString().slice(0, 10)} value={form.dob} onChange={handleChange} required />
              </div>

              <div className="form-field">
                <label htmlFor="email">Email Address *</label>
                <input id="email" name="email" type="email" value={form.email} onChange={handleChange} maxLength={254} required />
              </div>
              {isAdmin && (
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
              <div className="form-field">
                <label htmlFor="branch">Branch *</label>
                <select
                  id="branch"
                  name="branch"
                  value={form.branch}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Branch</option>
                  <option value="Baner">Baner</option>
                  <option value="Pashan">Pashan</option>
                  <option value="Wakad">Wakad</option>
                  <option value="Other">Other</option>
                </select>
              </div>

            </div>
          </section>

          <section className="form-section">
            <h2>5. Upload Documents</h2>
            <p className="form-help">* Required documents</p>

            <div className="form-grid">
              <div className="form-field">
                <label htmlFor="photo">Student Photo *</label>
                <input id="photo" type="file" accept="image/*" onChange={handlePhoto} required />
                <small>Image only, up to 2 MB. Must be 250 × 250 pixels.</small>
                {photo && <small>Selected: {photo.name}</small>}
              </div>

              <div className="form-field">
                <label htmlFor="birthCertificate">Birth Certificate PDF *</label>
                <input id="birthCertificate" type="file" accept=".pdf,application/pdf" onChange={(e) => handlePdf(e, setBirthCertificate)} required />
                <small>PDF only, maximum 500 KB.</small>
                {birthCertificate && <small>Selected: {birthCertificate.name}</small>}
              </div>

              {form.maritalStatus === "Married" && (
                <div className="form-field full-width">
                  <label htmlFor="marriageCertificate">Marriage Certificate PDF *</label>
                  <input id="marriageCertificate" type="file" accept=".pdf,application/pdf" onChange={(e) => handlePdf(e, setMarriageCertificate)} required />
                  <small>PDF only, maximum 500 KB.</small>
                  {marriageCertificate && <small>Selected: {marriageCertificate.name}</small>}
                </div>
              )}
            </div>
          </section>

          <section className="form-section">
            <h2>6. Additional Information</h2>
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

            <button type="submit" className="submit-button" disabled={loading}>
              {loading
                ? "Submitting..."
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
