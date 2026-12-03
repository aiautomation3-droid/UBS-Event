import EventIdChip from "../../../shared/components/EventIdChip.jsx";

export default function NameAlertsTab({
  alerts = [],
  isLoading,
  isBusy,
  onApprove,
  onRevert
}) {
  if (isLoading) {
    return <div className="empty-state">Loading name change alerts...</div>;
  }

  if (alerts.length === 0) {
    return (
      <div className="empty-state">
        No student name changes reported yet. When a teacher edits a student&apos;s name, minor
        typos and full replacements appear here automatically.
      </div>
    );
  }

  return (
    <div>
      <div className="muted" style={{ marginBottom: "12px" }}>
        Automatically detects whether a teacher fixed a small spelling typo or replaced the
        student&apos;s entire name with someone else.
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>School</th>
              <th>Original Name</th>
              <th>Updated Name</th>
              <th>Alert Type</th>
              <th>Admin Action</th>
            </tr>
          </thead>
          <tbody>
            {alerts.map((s) => {
              const isMajor = s.nameChangeSeverity === "major";
              return (
                <tr key={s.uid} className={isMajor && !s.nameChangeResolved ? "row-rejected" : ""}>
                  <td>
                    <EventIdChip studentId={s.studentId} />
                  </td>
                  <td>
                    <strong>{s.school?.name || s.schoolId}</strong>
                  </td>
                  <td>
                    <span style={{ textDecoration: "line-through", color: "#64748b" }}>
                      {s.originalName}
                    </span>
                  </td>
                  <td>
                    <strong>{s.name}</strong>
                  </td>
                  <td>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      {isMajor ? (
                        <span className="badge badge-danger">⚠ Full Name Replaced!</span>
                      ) : (
                        <span className="badge badge-info">Minor Spelling Fix</span>
                      )}
                      {s.nameChangeResolved && (
                        <span className="badge badge-success">Admin Reviewed</span>
                      )}
                    </div>
                  </td>
                  <td>
                    {!s.nameChangeResolved && isMajor ? (
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          disabled={isBusy}
                          onClick={() => onApprove(s.uid)}
                        >
                          Approve Change
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          disabled={isBusy}
                          onClick={() => onRevert(s.uid)}
                        >
                          Revert to Original
                        </button>
                      </div>
                    ) : (
                      <span className="muted">Logged</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
