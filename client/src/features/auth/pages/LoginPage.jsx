import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail, Trophy } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";

export function getHomePathForRole(role) {
  return role === "admin" ? "/admin" : "/teacher";
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isInitializing, login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isInitializing) {
    return <div className="loading-screen">Checking session...</div>;
  }

  if (isAuthenticated && user) {
    return <Navigate to={getHomePathForRole(user.role)} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const loggedInUser = await login({ email, password });
      navigate(getHomePathForRole(loggedInUser.role), { replace: true });
    } catch (err) {
      const apiMsg = err.response?.data?.error?.message;
      const status = err.response?.status;
      const msg = apiMsg
        ? apiMsg
        : !status || status >= 500
          ? "Cannot reach backend server (port 5000). Make sure the server is running and connected to MongoDB Atlas."
          : "Invalid email or password. Please try again.";
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-header">
          <div className="brand-icon" aria-hidden="true">
            <Trophy size={22} />
          </div>
          <div>
            <h1 style={{ fontSize: "19px", fontWeight: 800, letterSpacing: "-0.02em" }}>
              Event Verification Portal
            </h1>
            <p className="muted" style={{ fontSize: "12.5px" }}>
              Sign in to access your assigned portal
            </p>
          </div>
        </div>

        {errorMessage && <div className="error-banner">{errorMessage}</div>}

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "15px" }}>
          <div>
            <label className="field-label" htmlFor="loginEmail">
              Email Address
            </label>
            <div className="input-wrap">
              <span className="input-icon">
                <Mail size={16} />
              </span>
              <input
                id="loginEmail"
                type="email"
                className="input-with-icon"
                placeholder="you@eventportal.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="loginPassword">
              Password
            </label>
            <div className="input-wrap">
              <span className="input-icon">
                <Lock size={16} />
              </span>
              <input
                id="loginPassword"
                type={showPassword ? "text" : "password"}
                className="input-with-icon"
                style={{ paddingRight: "40px" }}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                style={{
                  position: "absolute",
                  right: "10px",
                  background: "none",
                  border: "none",
                  color: "#64748b",
                  cursor: "pointer",
                  display: "grid",
                  placeItems: "center"
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%", padding: "11px 16px", marginTop: "4px" }}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}
