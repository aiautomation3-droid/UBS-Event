import EventIdChip from "../../../shared/components/EventIdChip.jsx";
import { getInitials } from "../../../shared/utils/initials.js";

export default function StudentRosterTable({ students, isLoading, onSelectStudent }) {
  if (isLoading) {
    return <div className="empty-state">Loading school students...</div>;
  }

  if (!students || students.length === 0) {
    return (
      <div className="table-wrap">
        <div className="empty-state">
          No students found. Add a walk-in student or adjust your filters.
        </div>
      </div>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Event ID</th>
            <th>Student Name &amp; Status</th>
            <th>Gender / YOB / Age</th>
            <th>Category</th>
            <th>Documents</th>
            <th>Attendance</th>
            <th style={{ textAlign: "right" }}>Action</th>
          </tr>
        </thead>
        <tbody>
          {students.map((s) => {
            let rowClass = "";
            let statusMarkup = <span className="badge badge-neutral">Pending Review</span>;

            if (s.status === "confirmed") {
              rowClass = "row-confirmed";
              statusMarkup = (
                <>
                  <span className="tick-circle" title="Confirmed for Event">
                    ✓
                  </span>
                  <span className="badge badge-success">Confirmed</span>
                </>
              );
            } else if (s.status === "absent") {
              rowClass = "row-absent";
              statusMarkup = (
                <span className="badge badge-warning">Not Coming: {s.absentReason}</span>
              );
            } else if (s.status === "rejected") {
              rowClass = "row-rejected";
              statusMarkup = (
                <span className="badge badge-danger">Rejected: {s.rejectReason}</span>
              );
            }

            let nameAlertMarkup = null;
            if (s.nameChangeSeverity === "major") {
              nameAlertMarkup = (
                <span className="badge badge-danger" title={`Original: ${s.originalName}`}>
                  Name Replaced (Admin Notified)
                </span>
              );
            } else if (s.nameChangeSeverity === "minor") {
              nameAlertMarkup = <span className="badge badge-info">Spelling Fixed</span>;
            }

            const avatarClass = s.gender === "Girl" ? "avatar-girl" : "avatar-boy";

            return (
              <tr key={s.uid} className={rowClass}>
                <td>
                  <EventIdChip studentId={s.studentId} />
                  {s.studentId !== s.originalStudentId && (
                    <div className="muted" style={{ fontSize: "11px", marginTop: "3px" }}>
                      Was: {s.originalStudentId}
                    </div>
                  )}
                </td>
                <td>
                  <div className="student-cell-wrap">
                    <div className={`avatar ${avatarClass}`}>{getInitials(s.name)}</div>
                    <div>
                      <div className="student-name-cell">
                        <strong style={{ fontSize: "14px" }}>{s.name}</strong>
                        {statusMarkup}
                        {nameAlertMarkup}
                      </div>
                      {s.name !== s.originalName && (
                        <div className="muted" style={{ fontSize: "11.5px" }}>
                          Original: {s.originalName}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td>
                  <span className={`badge ${s.gender === "Girl" ? "badge-girl" : "badge-boy"}`}>
                    {s.gender}
                  </span>
                  <div className="muted" style={{ fontSize: "12px", marginTop: "4px" }}>
                    YOB: <strong>{s.yob}</strong> ({s.age} yrs)
                  </div>
                </td>
                <td>
                  <span className={`badge ${s.category?.valid ? "badge-info" : "badge-danger"}`}>
                    {s.category?.categoryLabel}
                  </span>
                </td>
                <td>
                  <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                    {s.documents?.aadhaar ? (
                      <span className="badge badge-success">Aadhaar ✓</span>
                    ) : (
                      <span className="badge badge-neutral">No Aadhaar</span>
                    )}
                    {s.documents?.idCard ? (
                      <span className="badge badge-success">ID Card ✓</span>
                    ) : (
                      <span className="badge badge-neutral">No ID</span>
                    )}
                  </div>
                </td>
                <td>
                  <span
                    className={`badge ${
                      s.attendance === "Present" ? "badge-success" : "badge-warning"
                    }`}
                  >
                    {s.attendance}
                  </span>
                </td>
                <td style={{ textAlign: "right" }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onSelectStudent(s)}
                  >
                    Details
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
