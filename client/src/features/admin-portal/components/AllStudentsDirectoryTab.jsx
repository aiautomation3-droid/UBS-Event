import { useState } from "react";
import { Download, Plus, Search } from "lucide-react";
import EventIdChip from "../../../shared/components/EventIdChip.jsx";
import { ALL_18_CATEGORIES } from "../../../shared/constants/categories.js";
import { getInitials } from "../../../shared/utils/initials.js";

export default function AllStudentsDirectoryTab({
  directoryData,
  schools = [],
  filters,
  isLoading,
  isCreating,
  onFiltersChange,
  onCreateStudent,
  onExportCsv
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newStudent, setNewStudent] = useState({
    schoolId: "",
    name: "",
    gender: "Girl",
    yob: 2016
  });

  const students = directoryData?.students || [];
  const pagination = directoryData?.pagination || {
    page: 1,
    total: 0,
    totalPages: 1
  };

  async function handleCreateSubmit(e) {
    e.preventDefault();
    const ok = await onCreateStudent({
      ...newStudent,
      yob: Number(newStudent.yob)
    });
    if (ok) {
      setNewStudent({ schoolId: schools[0]?.id || "", name: "", gender: "Girl", yob: 2016 });
      setShowAddForm(false);
    }
  }

  return (
    <div>
      <div className="filter-bar">
        <div className="input-wrap">
          <span className="input-icon">
            <Search size={15} />
          </span>
          <input
            type="text"
            className="input-with-icon"
            placeholder="Search all students by name, ID, or school..."
            value={filters.search}
            onChange={(e) => onFiltersChange({ ...filters, search: e.target.value, page: 1 })}
          />
        </div>

        <select
          value={filters.schoolId}
          onChange={(e) => onFiltersChange({ ...filters, schoolId: e.target.value, page: 1 })}
        >
          <option value="all">All Schools</option>
          {schools.map((sc) => (
            <option key={sc.id} value={sc.id}>
              {sc.name} ({sc.code})
            </option>
          ))}
        </select>

        <select
          value={filters.categoryId}
          onChange={(e) => onFiltersChange({ ...filters, categoryId: e.target.value, page: 1 })}
        >
          <option value="all">All 18 Categories</option>
          {ALL_18_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          value={filters.status}
          onChange={(e) => onFiltersChange({ ...filters, status: e.target.value, page: 1 })}
        >
          <option value="all">All Statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="pending">Pending</option>
          <option value="absent">Not Coming</option>
          <option value="rejected">Rejected</option>
        </select>

        <button
          type="button"
          className="btn btn-primary btn-sm filter-tight"
          onClick={() => {
            if (!newStudent.schoolId && schools.length > 0) {
              setNewStudent((p) => ({ ...p, schoolId: schools[0].id }));
            }
            setShowAddForm((prev) => !prev);
          }}
        >
          <Plus size={14} />
          Add Student
        </button>

        <button
          type="button"
          className="btn btn-outline btn-sm filter-tight"
          onClick={onExportCsv}
        >
          <Download size={14} />
          Export CSV
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="card"
          style={{ background: "#f8fafc", marginBottom: "16px" }}
        >
          <div style={{ fontWeight: 700, fontSize: "14px", marginBottom: "10px" }}>
            Register Student in MongoDB
          </div>
          {schools.length === 0 ? (
            <div className="muted">
              Please create at least one School in the &ldquo;School Spelling Checks&rdquo; tab
              first.
            </div>
          ) : (
            <>
              <div className="form-grid-2">
                <div>
                  <label className="field-label">School *</label>
                  <select
                    value={newStudent.schoolId}
                    onChange={(e) => setNewStudent((p) => ({ ...p, schoolId: e.target.value }))}
                    required
                  >
                    <option value="">Select School</option>
                    {schools.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.name} ({sc.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label">Student Full Name *</label>
                  <input
                    type="text"
                    value={newStudent.name}
                    onChange={(e) => setNewStudent((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>
                <div>
                  <label className="field-label">Gender *</label>
                  <select
                    value={newStudent.gender}
                    onChange={(e) => setNewStudent((p) => ({ ...p, gender: e.target.value }))}
                  >
                    <option value="Girl">Girl</option>
                    <option value="Boy">Boy</option>
                  </select>
                </div>
                <div>
                  <label className="field-label">Year of Birth (YOB) *</label>
                  <input
                    type="number"
                    min={2005}
                    max={2023}
                    value={newStudent.yob}
                    onChange={(e) => setNewStudent((p) => ({ ...p, yob: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
                <button type="submit" className="btn btn-success btn-sm" disabled={isCreating}>
                  Save Student
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setShowAddForm(false)}
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {isLoading ? (
        <div className="empty-state">Loading students directory...</div>
      ) : students.length === 0 ? (
        <div className="table-wrap">
          <div className="empty-state">No students registered yet or matching filters.</div>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Student Name</th>
                <th>School</th>
                <th>Category / YOB</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) => {
                let badgeClass = "badge-neutral";
                if (s.status === "confirmed") badgeClass = "badge-success";
                else if (s.status === "rejected") badgeClass = "badge-danger";
                else if (s.status === "absent") badgeClass = "badge-warning";

                return (
                  <tr key={s.uid}>
                    <td>
                      <EventIdChip studentId={s.studentId} />
                    </td>
                    <td>
                      <div className="student-cell-wrap">
                        <div
                          className={`avatar ${s.gender === "Girl" ? "avatar-girl" : "avatar-boy"}`}
                          style={{ width: "30px", height: "30px", fontSize: "11px" }}
                        >
                          {getInitials(s.name)}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <strong>{s.name}</strong>
                          {s.status === "confirmed" && (
                            <span
                              className="tick-circle"
                              style={{ width: "18px", height: "18px", fontSize: "10px" }}
                            >
                              ✓
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>{s.school?.name || s.schoolId}</td>
                    <td>
                      {s.category?.categoryLabel} (YOB {s.yob})
                    </td>
                    <td>
                      <span className={`badge ${badgeClass}`}>{s.status}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="pagination">
        <span className="muted">
          Showing {students.length} of {pagination.total} students (Page {pagination.page} of{" "}
          {pagination.totalPages})
        </span>
        <div style={{ display: "flex", gap: "6px" }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={pagination.page <= 1}
            onClick={() => onFiltersChange({ ...filters, page: pagination.page - 1 })}
          >
            Prev
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() => onFiltersChange({ ...filters, page: pagination.page + 1 })}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
