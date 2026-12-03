import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "../../features/auth/context/AuthContext.jsx";
import { getHomePathForRole } from "../../features/auth/pages/LoginPage.jsx";

export default function UnauthorizedPage() {
  const { user } = useAuth();
  const homePath = user ? getHomePathForRole(user.role) : "/login";

  return (
    <div className="auth-shell">
      <div className="auth-card" style={{ textAlign: "center" }}>
        <div
          style={{
            width: "52px",
            height: "52px",
            borderRadius: "14px",
            background: "#fee2e2",
            color: "#dc2626",
            display: "grid",
            placeItems: "center",
            margin: "0 auto 14px"
          }}
        >
          <ShieldAlert size={26} />
        </div>
        <h1 style={{ fontSize: "20px", fontWeight: 800, marginBottom: "8px" }}>
          Access Restricted
        </h1>
        <p className="muted" style={{ marginBottom: "20px" }}>
          Your account does not have permission to view this portal.
        </p>
        <Link to={homePath} className="btn btn-primary" style={{ textDecoration: "none" }}>
          Return to My Portal
        </Link>
      </div>
    </div>
  );
}
