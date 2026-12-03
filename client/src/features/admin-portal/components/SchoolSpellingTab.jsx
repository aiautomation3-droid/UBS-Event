import { useState } from "react";
import { Plus, UserPlus } from "lucide-react";

export default function SchoolSpellingTab({
  schools = [],
  isLoading,
  isBusy,
  onCreateSchool,
  onCreateTeacher,
  onApplySpelling
}) {
  const [showAddSchool, setShowAddSchool] = useState(false);
  const [schoolForm, setSchoolForm] = useState({
    code: "",
    name: "",
    area: "",
    teacherName: "",
    teacherEmail: "",
    teacherPassword: ""
  });

  const [teacherModalSchool, setTeacherModalSchool] = useState(null);
  const [teacherForm, setTeacherForm] = useState({ name: "", email: "", password: "" });

  async function handleSchoolSubmit(e) {
    e.preventDefault();
    const ok = await onCreateSchool(schoolForm);
    if (ok) {
      setSchoolForm({
        code: "",
        name: "",
        area: "",
        teacherName: "",
        teacherEmail: "",
        teacherPassword: ""
      });
      setShowAddSchool(false);
    }
  }

  async function handleTeacherSubmit(e) {
    e.preventDefault();
    if (!teacherModalSchool) return;
    const ok = await onCreateTeacher({
      schoolId: teacherModalSchool.id,
      payload: teacherForm
    });
    if (ok) {
      setTeacherForm({ name: "", email: "", password: "" });
      setTeacherModalSchool(null);
    }
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "10px",
          marginBottom: "14px"
        }}
      >
        <div className="muted">
          Onboard real schools &amp; teacher accounts into MongoDB and review spelling requests.
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => setShowAddSchool((prev) => !prev)}
        >
          <Plus size={14} />
          Add School &amp; Teacher
        </button>
      </div>

      {showAddSchool && (
        <form
          onSubmit={handleSchoolSubmit}
          className="card"
          style={{ background: "#f8fafc", marginBottom: "16px" }}
        >
          <div style={{ fontWeight: 700, fontSize: "14px", marginBottom: "12px" }}>
            Register New School (Optional Teacher Login)
          </div>
          <div className="form-grid-2">
            <div>
              <label className="field-label">School Code *</label>
              <input
                type="text"
                placeholder="e.g. SCH-001"
                value={schoolForm.code}
                onChange={(e) => setSchoolForm((p) => ({ ...p, code: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="field-label">Area / Location *</label>
              <input
                type="text"
                placeholder="e.g. Pune Central"
                value={schoolForm.area}
                onChange={(e) => setSchoolForm((p) => ({ ...p, area: e.target.value }))}
                required
              />
            </div>
            <div style={{ gridColumn: "1 / -1" }}>
              <label className="field-label">Official School Name *</label>
              <input
                type="text"
                placeholder="Enter school name"
                value={schoolForm.name}
                onChange={(e) => setSchoolForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="field-label">Teacher Name (Optional)</label>
              <input
                type="text"
                placeholder="Coordinator full name"
                value={schoolForm.teacherName}
                onChange={(e) => setSchoolForm((p) => ({ ...p, teacherName: e.target.value }))}
              />
            </div>
            <div>
              <label className="field-label">Teacher Email (Optional)</label>
              <input
                type="email"
                placeholder="teacher@school.edu"
                value={schoolForm.teacherEmail}
                onChange={(e) => setSchoolForm((p) => ({ ...p, teacherEmail: e.target.value }))}
              />
            </div>
            <div>
              <label className="field-label">Teacher Password</label>
              <input
                type="password"
                placeholder="Required if Teacher Email provided"
                value={schoolForm.teacherPassword}
                onChange={(e) => setSchoolForm((p) => ({ ...p, teacherPassword: e.target.value }))}
              />
            </div>
          </div>
          <div style={{ display: "flex", gap: "8px", marginTop: "14px" }}>
            <button type="submit" className="btn btn-success btn-sm" disabled={isBusy}>
              Save School
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowAddSchool(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {teacherModalSchool && (
        <form
          onSubmit={handleTeacherSubmit}
          className="card"
          style={{ background: "#eef2ff", borderColor: "#c7d2fe", marginBottom: "16px" }}
        >
          <div style={{ fontWeight: 700, fontSize: "14px", marginBottom: "10px" }}>
            Add Teacher Account for {teacherModalSchool.name} ({teacherModalSchool.code})
          </div>
          <div className="form-grid-2">
            <div>
              <label className="field-label">Teacher Name *</label>
              <input
                type="text"
                value={teacherForm.name}
                onChange={(e) => setTeacherForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="field-label">Teacher Email *</label>
              <input
                type="email"
                value={teacherForm.email}
                onChange={(e) => setTeacherForm((p) => ({ ...p, email: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className="field-label">Password *</label>
              <input
                type="password"
                value={teacherForm.password}
                onChange={(e) => setTeacherForm((p) => ({ ...p, password: e.target.value }))}
                required
              />
            </div>
          </div>
          <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={isBusy}>
              Create Teacher Login
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setTeacherModalSchool(null)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="empty-state">Loading schools...</div>
      ) : schools.length === 0 ? (
        <div className="empty-state">
          No schools registered yet. Click &ldquo;Add School &amp; Teacher&rdquo; above to add your
          first real school.
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>School Name &amp; Area</th>
                <th>Spelling Status</th>
                <th>Teacher Logins</th>
                <th>Participation</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {schools.map((sc) => {
                let badge = <span className="badge badge-neutral">Not Verified Yet</span>;
                if (sc.spellingStatus === "verified") {
                  badge = <span className="badge badge-success">✓ Verified</span>;
                } else if (sc.spellingStatus === "flagged") {
                  badge = <span className="badge badge-warning">⚠ Correction Requested</span>;
                }

                return (
                  <tr
                    key={sc.id}
                    className={sc.spellingStatus === "flagged" ? "row-absent" : ""}
                  >
                    <td>
                      <strong>{sc.code}</strong>
                    </td>
                    <td>
                      <strong>{sc.name}</strong>
                      <div className="muted" style={{ fontSize: "11.5px" }}>
                        {sc.area}
                      </div>
                      {sc.spellingStatus === "flagged" && (
                        <div
                          style={{
                            color: "#b45309",
                            fontSize: "12px",
                            fontWeight: 600,
                            marginTop: "2px"
                          }}
                        >
                          Suggested: {sc.correctedName} ({sc.spellingNote})
                        </div>
                      )}
                    </td>
                    <td>{badge}</td>
                    <td>
                      {sc.teachers?.length > 0 ? (
                        sc.teachers.map((t) => (
                          <div key={t.id} style={{ fontSize: "12px" }}>
                            {t.email}
                          </div>
                        ))
                      ) : (
                        <span className="muted" style={{ fontSize: "12px" }}>
                          No teacher linked
                        </span>
                      )}
                    </td>
                    <td>
                      {sc.stats?.confirmed ?? 0} / {sc.stats?.total ?? 0} confirmed
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                        {sc.spellingStatus === "flagged" && (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            disabled={isBusy}
                            onClick={() => onApplySpelling({ schoolId: sc.id })}
                          >
                            Apply New Spelling
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => {
                            setTeacherModalSchool(sc);
                            setTeacherForm({
                              name: `${sc.name} Coordinator`,
                              email: "",
                              password: ""
                            });
                          }}
                        >
                          <UserPlus size={13} />
                          Add Teacher
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
