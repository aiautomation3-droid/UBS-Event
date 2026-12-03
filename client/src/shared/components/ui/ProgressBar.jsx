export default function ProgressBar({
  title,
  subtitle,
  total = 0,
  confirmed = 0,
  absent = 0,
  rejected = 0
}) {
  const safeTotal = total > 0 ? total : 1;

  return (
    <div className="progress-card">
      <div style={{ minWidth: "185px" }}>
        <div style={{ fontSize: "12.5px", fontWeight: 700 }}>{title}</div>
        <div className="muted" style={{ fontSize: "11.5px" }}>
          {subtitle}
        </div>
      </div>
      <div className="progress-track">
        <div
          className="progress-seg-confirmed"
          style={{ width: `${(confirmed / safeTotal) * 100}%` }}
        />
        <div
          className="progress-seg-absent"
          style={{ width: `${(absent / safeTotal) * 100}%` }}
        />
        <div
          className="progress-seg-rejected"
          style={{ width: `${(rejected / safeTotal) * 100}%` }}
        />
      </div>
    </div>
  );
}
