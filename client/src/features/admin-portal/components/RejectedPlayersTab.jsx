import EventIdChip from "../../../shared/components/EventIdChip.jsx";

export default function RejectedPlayersTab({ students = [], isLoading, isBusy, onRestore }) {
  if (isLoading) {
    return <div className="empty-state">Loading rejected players...</div>;
  }

  if (students.length === 0) {
    return <div className="empty-state">No rejected players currently logged.</div>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Student</th>
            <th>School</th>
            <th>Rejection Reason</th>
            <th>Remarks</th>
            <th>Admin Action</th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.uid} className="row-rejected">
              <td>
                <EventIdChip studentId={s.studentId} />
              </td>
              <td>
                <strong>{s.name}</strong>
                <div className="muted" style={{ fontSize: "11.5px" }}>
                  {s.category?.categoryLabel}
                </div>
              </td>
              <td>{s.school?.name || s.schoolId}</td>
              <td>
                <span className="badge badge-danger">{s.rejectReason}</span>
              </td>
              <td>{s.rejectNotes || "-"}</td>
              <td>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={isBusy}
                  onClick={() => onRestore(s.uid)}
                >
                  Restore to Pending
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
