import { useMemo, useState } from "react";
import { Building2, Check, Pencil, Search } from "lucide-react";

export default function SchoolSpellingCard({
  school,
  schoolsList = [],
  selectedSchoolId,
  onSelectSchool,
  onVerifySpelling,
  onFlagSpelling,
  isUpdating
}) {
  const [schoolSearch, setSchoolSearch] = useState("");
  const [showFixForm, setShowFixForm] = useState(false);
  const [correctedName, setCorrectedName] = useState("");
  const [spellingNote, setSpellingNote] = useState("");
  const [formError, setFormError] = useState("");

  const filteredSchools = useMemo(() => {
    const q = schoolSearch.trim().toLowerCase();
    if (!q) return schoolsList;
    return schoolsList.filter(
      (sc) =>
        sc.name.toLowerCase().includes(q) ||
        sc.code.toLowerCase().includes(q) ||
        sc.area.toLowerCase().includes(q)
    );
  }, [schoolsList, schoolSearch]);

  if (!school) return null;

  const emblemText = school.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  let boxClass = "school-verify-box";
  let statusBadge = <span className="badge badge-warning">Pending School Spelling Check</span>;

  if (school.spellingStatus === "verified") {
    boxClass = "school-verify-box verified";
    statusBadge = <span className="badge badge-success">✓ School Spelling Verified</span>;
  } else if (school.spellingStatus === "flagged") {
    boxClass = "school-verify-box flagged";
    statusBadge = (
      <span className="badge badge-warning">⚠ Spelling Correction Sent to Admin</span>
    );
  }

  function handleOpenFixForm() {
    setCorrectedName(school.correctedName || school.name || "");
    setSpellingNote(school.spellingNote || "");
    setFormError("");
    setShowFixForm((prev) => !prev);
  }

  async function handleSubmitFix(e) {
    e.preventDefault();
    const trimmed = correctedName.trim();
    if (!trimmed) {
      setFormError("Please enter the corrected school name.");
      return;
    }
    setFormError("");
    await onFlagSpelling({
      correctedName: trimmed,
      spellingNote: spellingNote.trim()
    });
    setShowFixForm(false);
  }

  const showSchoolPicker = schoolsList.length > 1;

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <div className="card-title">
            <span className="title-icon">
              <Building2 size={16} />
            </span>
            {showSchoolPicker
              ? "Select Your School & Verify School Spelling"
              : "Verify Your School Name & Spelling"}
          </div>
          <div className="muted" style={{ marginTop: "3px" }}>
            {showSchoolPicker
              ? `Choose from ${schoolsList.length} registered schools, verify school spelling, then manage participating students.`
              : "Confirm your registered school name and area, or report a spelling correction to the Admin before verifying participating students."}
          </div>
        </div>
        <span className="badge badge-info">
          {showSchoolPicker ? `${schoolsList.length} Schools Loaded` : school.code}
        </span>
      </div>

      {showSchoolPicker && (
        <div
          className="form-grid-2"
          style={{ marginBottom: "16px", alignItems: "end" }}
        >
          <div>
            <label className="field-label" htmlFor="teacherSchoolSearch">
              Quick Search School
            </label>
            <div className="input-wrap">
              <span className="input-icon">
                <Search size={15} />
              </span>
              <input
                id="teacherSchoolSearch"
                type="text"
                className="input-with-icon"
                placeholder="Search school name, code (SCH-001)..."
                value={schoolSearch}
                onChange={(e) => setSchoolSearch(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="field-label" htmlFor="teacherSchoolSelect">
              Choose School ({filteredSchools.length})
            </label>
            <select
              id="teacherSchoolSelect"
              value={selectedSchoolId || String(school._id)}
              onChange={(e) => onSelectSchool?.(e.target.value)}
            >
              {filteredSchools.length === 0 ? (
                <option value="">No matching schools found</option>
              ) : (
                filteredSchools.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.name} ({sc.code}) — {sc.studentCount} students
                  </option>
                ))
              )}
            </select>
          </div>
        </div>
      )}

      <div className={boxClass}>
        <div className="school-identity">
          <div className="school-emblem">{emblemText || "SC"}</div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <strong style={{ fontSize: "15.5px" }}>{school.name}</strong>
              <span className="badge badge-neutral">{school.code}</span>
              {statusBadge}
            </div>
            <div className="muted" style={{ marginTop: "4px" }}>
              Area: <strong>{school.area}</strong>
              {school.spellingStatus === "flagged" && school.correctedName && (
                <>
                  <br />
                  <span style={{ color: "#b45309", fontWeight: 600 }}>
                    Requested Spelling: &ldquo;{school.correctedName}&rdquo; (
                    {school.spellingNote || "No note"})
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-success btn-sm"
            onClick={onVerifySpelling}
            disabled={isUpdating}
          >
            <Check size={14} />
            Spelling &amp; Name Correct
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleOpenFixForm}
            disabled={isUpdating}
          >
            <Pencil size={13} />
            Report / Fix School Spelling
          </button>
        </div>
      </div>

      {showFixForm && (
        <form onSubmit={handleSubmitFix} className="school-spelling-edit">
          <div>
            <label className="field-label" htmlFor="schoolFixNameInput">
              Correct School Name / Spelling
            </label>
            <input
              id="schoolFixNameInput"
              type="text"
              value={correctedName}
              onChange={(e) => setCorrectedName(e.target.value)}
            />
            {formError && (
              <div style={{ color: "#dc2626", fontSize: "12px", marginTop: "4px" }}>
                {formError}
              </div>
            )}
          </div>
          <div>
            <label className="field-label" htmlFor="schoolFixNoteInput">
              Correction Note for Admin
            </label>
            <input
              id="schoolFixNoteInput"
              type="text"
              value={spellingNote}
              onChange={(e) => setSpellingNote(e.target.value)}
              placeholder="e.g. Correct spelling of school name / area"
            />
          </div>
          <div style={{ display: "flex", gap: "6px" }}>
            <button type="submit" className="btn btn-warning btn-sm" disabled={isUpdating}>
              Send to Admin
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowFixForm(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
