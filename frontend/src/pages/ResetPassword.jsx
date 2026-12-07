import { useState } from "react";
import axios from "axios";
import { Link, useParams, useNavigate } from "react-router-dom";

const API_URL = `${import.meta.env.BACKEND_API_URL}/api/auth`;

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();

    setMessage("");
    setError("");

    if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
      setError("Invalid or expired password reset link.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setError("Password must not exceed 72 UTF-8 bytes.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(
        `${API_URL}/reset-password`,
        {
          token,
          password,
          confirmPassword,
        }
      );

      setMessage(response.data.message);
      setSuccess(true);

      setPassword("");
      setConfirmPassword("");

      setTimeout(() => {
        navigate("/login", { replace: true });
      }, 2000);

    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Password reset failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card">

        <div className="login-logo">
          <img src="/logo.png" alt="UKS Logo" />
        </div>

        <h1>Reset Password</h1>

        <p className="login-subtitle">
          Create your new password.
        </p>

        {message && (
          <div className="login-success" role="status">
            {message}
          </div>
        )}

        {error && (
          <div className="login-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>

          <label htmlFor="new-password">
            New Password
          </label>

          <input
            id="new-password"
            type="password"
            placeholder="Enter new password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError("");
            }}
            autoComplete="new-password"
            minLength={8}
            required
            disabled={success}
          />

          <label htmlFor="confirm-password">
            Confirm Password
          </label>

          <input
            id="confirm-password"
            type="password"
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              setError("");
            }}
            autoComplete="new-password"
            minLength={8}
            required
            disabled={success}
          />

          <button
            className="login-button"
            type="submit"
            disabled={loading || success}
          >
            {loading
              ? "Updating..."
              : success
              ? "Password Updated"
              : "Reset Password"}
          </button>

        </form>

        <p className="login-footer">
          <Link to="/login">Back to Login</Link>
        </p>

      </section>
    </main>
  );
}