import { Outlet, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { LogOut, ShieldCheck, Trophy } from "lucide-react";
import { useAuth } from "../features/auth/context/AuthContext.jsx";
import { axiosClient } from "../shared/api/axiosClient.js";
import { EVENT_YEAR } from "../shared/constants/categories.js";

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const { data: overview } = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: async () => {
      const res = await axiosClient.get("/admin/overview");
      return res.data.data;
    },
    staleTime: 30_000
  });

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  const urgentCount = overview?.urgentAlertsCount ?? 0;

  return (
    <div>
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon" aria-hidden="true">
            <Trophy size={22} />
          </div>
          <div>
            <div className="brand-title-row">
              <h1>Event Admin Control Center</h1>
              <span className="year-pill">Season {EVENT_YEAR}</span>
            </div>
            <p>142 Schools • 545 Students • 18 Categories &amp; Verification Alerts</p>
          </div>
        </div>

        <div className="topbar-controls">
          <span className="portal-pill">
            <ShieldCheck size={15} />
            <span>{user?.name || "Admin"}</span>
            {urgentCount > 0 && <span className="alert-count-pill">{urgentCount}</span>}
          </span>
          <button type="button" className="btn btn-ghost-light btn-sm" onClick={handleLogout}>
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </header>

      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}
