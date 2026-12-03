import { AlertTriangle, Check, Flag, Users, XCircle } from "lucide-react";
import ProgressBar from "../../../shared/components/ui/ProgressBar.jsx";

export default function AdminStatsGrid({ overview }) {
  if (!overview) return null;

  const cards = [
    {
      label: "Total Students",
      value: overview.totalStudents,
      sub: `Across ${overview.totalSchools} schools • 18 categories`,
      color: "var(--text)",
      iconBg: "#eef2ff",
      iconColor: "#4f46e5",
      Icon: Users
    },
    {
      label: "Confirmed (✓)",
      value: overview.confirmed,
      sub: `${overview.pending} pending teacher review`,
      color: "var(--success)",
      iconBg: "#d1fae5",
      iconColor: "#059669",
      Icon: Check
    },
    {
      label: "Full Name Alerts",
      value: overview.unresolvedMajorNameChanges,
      sub: `Unresolved (${overview.totalNameEdits} total edits)`,
      color: "var(--danger)",
      iconBg: "#fee2e2",
      iconColor: "#dc2626",
      Icon: AlertTriangle
    },
    {
      label: "Rejected Players",
      value: overview.rejected,
      sub: "With teacher rejection reasons",
      color: "var(--danger)",
      iconBg: "#fee2e2",
      iconColor: "#dc2626",
      Icon: XCircle
    },
    {
      label: "Absent / School Flags",
      value: `${overview.absent} / ${overview.flaggedSchools}`,
      sub: "Not coming / Spelling flags",
      color: "var(--warning)",
      iconBg: "#fef3c7",
      iconColor: "#d97706",
      Icon: Flag
    }
  ];

  return (
    <>
      <div className="stats-grid">
        {cards.map(({ label, value, sub, color, iconBg, iconColor, Icon }) => (
          <div className="stat-card" key={label}>
            <div className="stat-top">
              <div className="stat-label">{label}</div>
              <div className="stat-icon" style={{ background: iconBg, color: iconColor }}>
                <Icon size={16} />
              </div>
            </div>
            <div className="stat-value" style={{ color }}>
              {value}
            </div>
            <div className="stat-sub">{sub}</div>
          </div>
        ))}
      </div>

      <ProgressBar
        title={`Overall Event Readiness: ${overview.readinessPercent}%`}
        subtitle={`${overview.confirmed} confirmed • ${overview.absent} absent • ${overview.rejected} rejected`}
        total={overview.totalStudents}
        confirmed={overview.confirmed}
        absent={overview.absent}
        rejected={overview.rejected}
      />
    </>
  );
}
