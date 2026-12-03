export default function EventIdChip({ studentId, large = false }) {
  return (
    <span
      className="id-chip"
      style={large ? { fontSize: "16px", padding: "5px 11px" } : undefined}
    >
      {studentId}
    </span>
  );
}
