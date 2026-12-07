
import { useState } from "react";
import axios from "axios";
import "./Signup.css";
import { Link, useNavigate } from "react-router-dom";

const API_URL = `${import.meta.env.BACKEND_API_URL}/api/signup`;

export default function Signup() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function handleChange(event) {
    setForm({
      ...form,
      [event.target.name]: event.target.value,
    });
  }

  async function sendOtp(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(`${API_URL}/send-otp`, form);

      setMessage(response.data.message);
      setStep(2);

      // Passwords are not needed in frontend after the request.
      setForm((previous) => ({
        ...previous,
        password: "",
        confirmPassword: "",
      }));
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not send OTP. Check whether the backend is running."
      );
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the 6-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(`${API_URL}/verify-otp`, {
        email: form.email,
        otp,
      });

      setMessage(response.data.message);

      // Signup is complete. Go to login.
      setTimeout(() => navigate("/login"), 1200);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "OTP verification failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  async function resendOtp() {
    setError("");
    setMessage(
      "For security, request a new OTP by returning to signup and submitting the form again."
    );
    setStep(1);
  }

  return (
    <main className="signup-page">
      <section className="signup-card">
        <h1>Create Account</h1>
        <p className="signup-subtitle">
          {step === 1
            ? "Register your UKS account"
            : "Verify your email address"}
        </p>

        {message && <div className="signup-success">{message}</div>}
        {error && <div className="signup-error">{error}</div>}

        {step === 1 ? (
          <form onSubmit={sendOtp}>
            <label htmlFor="name">Full Name</label>
            <input
              id="name"
              name="name"
              type="text"
              placeholder="Enter your full name"
              value={form.name}
              onChange={handleChange}
              autoComplete="name"
              maxLength={100}
              required
            />

            <label htmlFor="email">Gmail Address</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="you@gmail.com"
              value={form.email}
              onChange={handleChange}
              autoComplete="email"
              required
            />

            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              placeholder="At least 8 characters"
              value={form.password}
              onChange={handleChange}
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
            />

            <label htmlFor="confirmPassword">Confirm Password</label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              placeholder="Re-enter your password"
              value={form.confirmPassword}
              onChange={handleChange}
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? "Sending OTP..." : "Send Email OTP"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyOtp}>
            <p>
              We sent a verification code to <strong>{form.email}</strong>.
              Check your inbox and spam folder.
            </p>

            <label htmlFor="otp">6-digit OTP</label>
            <input
              id="otp"
              name="otp"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="Enter OTP"
              value={otp}
              onChange={(event) =>
                setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))
              }
              autoComplete="one-time-code"
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? "Verifying..." : "Verify OTP & Signup"}
            </button>

            <button
              type="button"
              className="secondary-button"
              disabled={loading}
              onClick={resendOtp}
            >
              Back to Signup
            </button>
          </form>
        )}

        <p className="signup-footer">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </section>
    </main>
  );
}
