import { AlertCircle, Check, Clock, Users, XCircle } from "lucide-react";
import ProgressBar from "../../../shared/components/ui/ProgressBar.jsx";

export default function SchoolStatsGrid({ stats }) {
  if (!stats) return null;

  const cards = [
    {
      label: "School Students",
      value: stats.total,
      sub: "Registered for event",
      color: "var(--text)",
      iconBg: "#eef2ff",
      iconColor: "#4f46e5",
      Icon: Users
    },
    {
      label: "Confirmed (Tick)",
      value: stats.confirmed,
      sub: "Ready for event",
      color: "var(--success)",
      iconBg: "#d1fae5",
      iconColor: "#059669",
      Icon: Check
    },
    {
      label: "Pending Review",
      value: stats.pending,
      sub: "Awaiting teacher submit",
      color: "var(--primary)",
      iconBg: "#e0f2fe",
      iconColor: "#0284c7",
      Icon: Clock
    },
    {
      label: "Not Coming",
      value: stats.absent,
      sub: "With reason logged",
      color: "var(--warning)",
      iconBg: "#fef3c7",
      iconColor: "#d97706",
      Icon: AlertCircle
    },
    {
      label: "Rejected Players",
      value: stats.rejected,
      sub: "Reported to Admin",
      color: "var(--danger)",
      iconBg: "#fee2e2",
      iconColor: "#dc2626",
      Icon: XCircle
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
        title={`Verification Progress: ${stats.readinessPercent}%`}
        subtitle={`${stats.confirmed} confirmed • ${stats.pending} pending`}
        total={stats.total}
        confirmed={stats.confirmed}
        absent={stats.absent}
        rejected={stats.rejected}
      />
    </>
  );
}
