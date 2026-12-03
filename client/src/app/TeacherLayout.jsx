import { Outlet, useNavigate } from "react-router-dom";
import { GraduationCap, LogOut, Trophy } from "lucide-react";
import { useAuth } from "../features/auth/context/AuthContext.jsx";
import { EVENT_YEAR } from "../shared/constants/categories.js";

export default function TeacherLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  return (
    <div>
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon" aria-hidden="true">
            <Trophy size={22} />
          </div>
          <div>
            <div className="brand-title-row">
              <h1>School Teacher Verification Portal</h1>
              <span className="year-pill">Season {EVENT_YEAR}</span>
            </div>
            <p>
              {user?.school
                ? `${user.school.name} (${user.school.code}) • ${user.school.area}`
                : "Select School • Verify Spelling & Participating Students"}
            </p>
          </div>
        </div>

        <div className="topbar-controls">
          <span className="portal-pill">
            <GraduationCap size={15} />
            <span>{user?.name || "Teacher"}</span>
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
