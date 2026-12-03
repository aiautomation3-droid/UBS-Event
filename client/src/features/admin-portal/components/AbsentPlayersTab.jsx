import EventIdChip from "../../../shared/components/EventIdChip.jsx";

export default function AbsentPlayersTab({ students = [], isLoading }) {
  if (isLoading) {
    return <div className="empty-state">Loading absent players...</div>;
  }

  if (students.length === 0) {
    return <div className="empty-state">No absent / not-coming players logged.</div>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Student</th>
            <th>School</th>
            <th>Reason for Not Coming</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => (
            <tr key={s.uid} className="row-absent">
              <td>
                <EventIdChip studentId={s.studentId} />
              </td>
              <td>
                <strong>{s.name}</strong>
              </td>
              <td>{s.school?.name || s.schoolId}</td>
              <td>
                <span className="badge badge-warning">{s.absentReason}</span>
              </td>
              <td>{s.absentNotes || "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
