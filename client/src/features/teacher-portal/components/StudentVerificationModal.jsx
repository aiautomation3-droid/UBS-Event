import { useEffect, useState } from "react";
import EventIdChip from "../../../shared/components/EventIdChip.jsx";
import {
  ABSENT_REASONS,
  EVENT_YEAR,
  REJECTION_REASONS,
  generateStudentId,
  getCategoryInfo
} from "../../../shared/constants/categories.js";
import { getInitials } from "../../../shared/utils/initials.js";
import { classifyNameChange } from "../../../shared/utils/levenshtein.js";
import DocumentUploadBox from "./DocumentUploadBox.jsx";

export default function StudentVerificationModal({
  isOpen,
  mode,
  student,
  school,
  isSaving,
  isUploadingDoc,
  onClose,
  onSaveStudent,
  onUploadDocument,
  onDeleteDocument
}) {
  const isCreateMode = mode === "create";

  const [name, setName] = useState("");
  const [yob, setYob] = useState(2016);
  const [gender, setGender] = useState("Girl");
  const [attendance, setAttendance] = useState("Present");
  const [decisionMode, setDecisionMode] = useState("confirmed");
  const [absentReason, setAbsentReason] = useState(ABSENT_REASONS[0]);
  const [absentNotes, setAbsentNotes] = useState("");
  const [rejectReason, setRejectReason] = useState(REJECTION_REASONS[0]);
  const [rejectNotes, setRejectNotes] = useState("");
  const [validationError, setValidationError] = useState("");
  const [aadhaarBanner, setAadhaarBanner] = useState("");

  // Files staged only during walk-in creation before student UID exists
  const [pendingAadhaarFile, setPendingAadhaarFile] = useState(null);
  const [pendingIdCardFile, setPendingIdCardFile] = useState(null);

  useEffect(() => {
    if (!isOpen) return;

    if (isCreateMode) {
      setName("");
      setYob(2016);
      setGender("Girl");
      setAttendance("Present");
      setDecisionMode("confirmed");
      setAbsentReason(ABSENT_REASONS[0]);
      setAbsentNotes("");
      setRejectReason(REJECTION_REASONS[0]);
      setRejectNotes("");
      setPendingAadhaarFile(null);
      setPendingIdCardFile(null);
      setAadhaarBanner("");
      setValidationError("");
      return;
    }

    if (student) {
      setName(student.name || "");
      setYob(student.yob || 2016);
      setGender(student.gender || "Girl");
      setAttendance(student.attendance || "Present");
      setDecisionMode(
        student.status === "absent"
          ? "absent"
          : student.status === "rejected"
            ? "rejected"
            : "confirmed"
      );
      setAbsentReason(student.absentReason || ABSENT_REASONS[0]);
      setAbsentNotes(student.absentNotes || "");
      setRejectReason(student.rejectReason || REJECTION_REASONS[0]);
      setRejectNotes(student.rejectNotes || "");
      setPendingAadhaarFile(null);
      setPendingIdCardFile(null);
      setAadhaarBanner("");
      setValidationError("");
    }
  }, [isOpen, isCreateMode, student]);

  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(event) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const numericYob = Number(yob) || 2016;
  const catInfo = getCategoryInfo(gender, numericYob, EVENT_YEAR);

  const sameBucketAsCurrent =
    !isCreateMode &&
    student &&
    gender === student.gender &&
    numericYob === Number(student.yob);

  const previewStudentId = sameBucketAsCurrent
    ? student.studentId
    : generateStudentId(gender, numericYob, 1, EVENT_YEAR);

  const originalName = isCreateMode ? name : student?.originalName || "";
  const nameDiff = isCreateMode
    ? { severity: "none", similarity: 100 }
    : classifyNameChange(originalName, name);

  function handleAttendanceChange(nextAttendance) {
    setAttendance(nextAttendance);
    if (nextAttendance === "Absent" && decisionMode === "confirmed") {
      setDecisionMode("absent");
    }
  }

  function handleDecisionChange(nextMode) {
    setDecisionMode(nextMode);
    if (nextMode === "absent") {
      setAttendance("Absent");
    } else if (nextMode === "confirmed" && attendance === "Absent") {
      setAttendance("Present");
    }
  }

  async function handleSelectAadhaar(file) {
    setValidationError("");
    if (isCreateMode) {
      setPendingAadhaarFile(file);
      const match = file.name.match(/(200[7-9]|201[0-9]|202[0-2])/);
      if (match) {
        const detected = Number(match[1]);
        setYob(detected);
        setAadhaarBanner(`✓ YOB ${detected} detected from ${file.name}.`);
      } else {
        setAadhaarBanner("");
      }
      return;
    }

    const result = await onUploadDocument({
      uid: student.uid,
      docType: "aadhaar",
      file
    });
    if (result?.autoUpdated) {
      setYob(result.autoUpdated.newYob);
      setAadhaarBanner(
        `✓ Aadhaar scanned (${file.name}): YOB updated ${result.autoUpdated.oldYob} → ${result.autoUpdated.newYob} • ID updated ${result.autoUpdated.oldStudentId} → ${result.autoUpdated.newStudentId}`
      );
    }
  }

  async function handleSelectIdCard(file) {
    setValidationError("");
    if (isCreateMode) {
      setPendingIdCardFile(file);
      return;
    }
    await onUploadDocument({
      uid: student.uid,
      docType: "idCard",
      file
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setValidationError("");

    const trimmedName = name.trim();
    if (!trimmedName) {
      setValidationError("Student name cannot be empty.");
      return;
    }

    if (!Number.isInteger(numericYob) || numericYob < 2005 || numericYob > 2023) {
      setValidationError("Please enter a valid Year of Birth (2005–2023).");
      return;
    }

    if (decisionMode === "confirmed" && !catInfo.valid) {
      setValidationError(
        "Age is outside 7–15 years. Please fix YOB or reject player for age mismatch."
      );
      return;
    }

    if (decisionMode === "absent" && !absentReason) {
      setValidationError("Please select a reason for Not Coming.");
      return;
    }

    if (decisionMode === "rejected" && !rejectReason) {
      setValidationError("Please select a rejection reason.");
      return;
    }

    await onSaveStudent({
      isCreateMode,
      uid: student?.uid,
      payload: {
        name: trimmedName,
        gender,
        yob: numericYob,
        attendance: decisionMode === "absent" ? "Absent" : attendance,
        status: decisionMode,
        absentReason: decisionMode === "absent" ? absentReason : "",
        absentNotes: decisionMode === "absent" ? absentNotes.trim() : "",
        rejectReason: decisionMode === "rejected" ? rejectReason : "",
        rejectNotes: decisionMode === "rejected" ? rejectNotes.trim() : ""
      },
      pendingFiles: {
        aadhaar: pendingAadhaarFile,
        idCard: pendingIdCardFile
      }
    });
  }

  let submitBtnClass = "btn btn-success";
  let submitLabel = "✓ Submit & Confirm Student";
  let footerHint = "Submitting marks this student Confirmed with a green ✓ tick.";

  if (decisionMode === "absent") {
    submitBtnClass = "btn btn-warning";
    submitLabel = "Save as Not Coming";
    footerHint = "Student will be marked Not Coming with the selected reason.";
  } else if (decisionMode === "rejected") {
    submitBtnClass = "btn btn-danger";
    submitLabel = "Reject Player & Notify Admin";
    footerHint = "Rejected player and reason will immediately appear in Admin Dashboard.";
  }

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="studentModalTitle">
        <div className="modal-header">
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div className={`avatar ${gender === "Girl" ? "avatar-girl" : "avatar-boy"}`}>
              {getInitials(name || student?.name || "NS")}
            </div>
            <div>
              <h2 id="studentModalTitle" style={{ fontSize: "17px", fontWeight: 700 }}>
                {isCreateMode ? "Add Walk-in Student" : `Student Details — ${student?.name}`}
              </h2>
              <p className="muted">
                {school?.name} {student?.uid ? `• Record ${student.uid}` : "• New Registration"}
              </p>
            </div>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            Close ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {validationError && <div className="error-banner">{validationError}</div>}

            <div className="live-id-banner">
              <div>
                <div
                  className="muted"
                  style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase" }}
                >
                  {sameBucketAsCurrent
                    ? "Assigned Event ID & Category"
                    : "Projected Event ID & Category"}
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    marginTop: "5px",
                    flexWrap: "wrap"
                  }}
                >
                  <EventIdChip
                    studentId={sameBucketAsCurrent ? previewStudentId : `${previewStudentId.slice(0, -2)}xx`}
                    large
                  />
                  <span className="badge badge-info">{catInfo.categoryLabel}</span>
                  {!catInfo.valid && (
                    <span className="badge badge-danger">Age outside 7–15 range!</span>
                  )}
                </div>
              </div>
              {!isCreateMode && student && (
                <div style={{ textAlign: "right" }}>
                  <div className="muted" style={{ fontSize: "11.5px" }}>
                    Original ID: <strong>{student.originalStudentId}</strong>
                  </div>
                  <div className="muted" style={{ fontSize: "11.5px" }}>
                    Original Name: <strong>{student.originalName}</strong>
                  </div>
                </div>
              )}
            </div>

            <div className="form-grid-2">
              <div>
                <label className="field-label" htmlFor="modalStudentName">
                  Student Full Name
                </label>
                <input
                  id="modalStudentName"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter full student name"
                />
                {nameDiff.severity === "major" && (
                  <div className="name-warning-box major">
                    ⚠ Full Name Changed! (&ldquo;{originalName}&rdquo; → &ldquo;{name.trim()}&rdquo;,{" "}
                    {nameDiff.similarity}% match). Admin will be alerted immediately!
                  </div>
                )}
                {nameDiff.severity === "minor" && (
                  <div className="name-warning-box minor">
                    ✎ Minor spelling correction detected ({nameDiff.similarity}% match with &ldquo;
                    {originalName}&rdquo;).
                  </div>
                )}
              </div>

              <div>
                <label className="field-label" htmlFor="modalAttendance">
                  Attendance
                </label>
                <select
                  id="modalAttendance"
                  value={attendance}
                  onChange={(e) => handleAttendanceChange(e.target.value)}
                >
                  <option value="Present">Present (Participating)</option>
                  <option value="Absent">Absent / Not Attending</option>
                </select>
              </div>

              <div>
                <label className="field-label" htmlFor="modalYob">
                  Year of Birth (YOB)
                </label>
                <input
                  id="modalYob"
                  type="number"
                  min={2005}
                  max={2023}
                  value={yob}
                  onChange={(e) => setYob(e.target.value)}
                />
                <div className="muted" style={{ fontSize: "11.5px", marginTop: "4px" }}>
                  Calculated Age ({EVENT_YEAR}): {Number.isNaN(catInfo.age) ? "-" : `${catInfo.age} yrs`}
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="modalGender">
                  Gender
                </label>
                <select
                  id="modalGender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                >
                  <option value="Girl">Girl (Prefix: G)</option>
                  <option value="Boy">Boy (Prefix: B)</option>
                </select>
              </div>
            </div>

            <div className="form-grid-2" style={{ marginTop: "18px" }}>
              <DocumentUploadBox
                uid={student?.uid}
                schoolId={school?._id || school?.id}
                docType="aadhaar"
                title="Aadhaar Card (Auto-Updates YOB, Category & ID)"
                subtitle="Image or PDF up to 5 MB (e.g. aadhaar_2015.jpg)"
                docMeta={student?.documents?.aadhaar}
                pendingFile={pendingAadhaarFile}
                autoUpdateBanner={aadhaarBanner}
                isBusy={isUploadingDoc || isSaving}
                onSelectFile={handleSelectAadhaar}
                onRemove={() => {
                  if (isCreateMode) {
                    setPendingAadhaarFile(null);
                    setAadhaarBanner("");
                  } else {
                    setAadhaarBanner("");
                    onDeleteDocument({ uid: student.uid, docType: "aadhaar" });
                  }
                }}
              />

              <DocumentUploadBox
                uid={student?.uid}
                schoolId={school?._id || school?.id}
                docType="idCard"
                title="School ID Card"
                subtitle="Current academic year student ID image or PDF"
                docMeta={student?.documents?.idCard}
                pendingFile={pendingIdCardFile}
                isBusy={isUploadingDoc || isSaving}
                onSelectFile={handleSelectIdCard}
                onRemove={() => {
                  if (isCreateMode) {
                    setPendingIdCardFile(null);
                  } else {
                    onDeleteDocument({ uid: student.uid, docType: "idCard" });
                  }
                }}
              />
            </div>

            <div className="action-panel">
              <div className="field-label" style={{ marginBottom: "10px" }}>
                Teacher Verification Decision
              </div>
              <div className="decision-grid">
                <label
                  className={`decision-card ${
                    decisionMode === "confirmed" ? "selected-confirmed" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="decisionMode"
                    value="confirmed"
                    checked={decisionMode === "confirmed"}
                    onChange={() => handleDecisionChange("confirmed")}
                  />
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#065f46" }}>
                      ✓ Verify &amp; Confirm
                    </div>
                    <div className="muted" style={{ fontSize: "11px" }}>
                      Adds green tick for event
                    </div>
                  </div>
                </label>

                <label
                  className={`decision-card ${
                    decisionMode === "absent" ? "selected-absent" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="decisionMode"
                    value="absent"
                    checked={decisionMode === "absent"}
                    onChange={() => handleDecisionChange("absent")}
                  />
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#92400e" }}>
                      Not Coming
                    </div>
                    <div className="muted" style={{ fontSize: "11px" }}>
                      Log absence reason
                    </div>
                  </div>
                </label>

                <label
                  className={`decision-card ${
                    decisionMode === "rejected" ? "selected-rejected" : ""
                  }`}
                >
                  <input
                    type="radio"
                    name="decisionMode"
                    value="rejected"
                    checked={decisionMode === "rejected"}
                    onChange={() => handleDecisionChange("rejected")}
                  />
                  <div>
                    <div style={{ fontSize: "13px", fontWeight: 700, color: "#991b1b" }}>
                      Reject Player
                    </div>
                    <div className="muted" style={{ fontSize: "11px" }}>
                      Flags &amp; alerts Admin
                    </div>
                  </div>
                </label>
              </div>

              {decisionMode === "absent" && (
                <div className="form-grid-2">
                  <div>
                    <label className="field-label" htmlFor="absentReasonSelect">
                      Reason for Not Coming *
                    </label>
                    <select
                      id="absentReasonSelect"
                      value={absentReason}
                      onChange={(e) => setAbsentReason(e.target.value)}
                    >
                      {ABSENT_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="absentNotesInput">
                      Additional Notes
                    </label>
                    <input
                      id="absentNotesInput"
                      type="text"
                      value={absentNotes}
                      onChange={(e) => setAbsentNotes(e.target.value)}
                      placeholder="Optional details for event coordinator..."
                    />
                  </div>
                </div>
              )}

              {decisionMode === "rejected" && (
                <div className="form-grid-2">
                  <div>
                    <label className="field-label" htmlFor="rejectReasonSelect">
                      Rejection Reason (Sent to Admin) *
                    </label>
                    <select
                      id="rejectReasonSelect"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                    >
                      {REJECTION_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="rejectNotesInput">
                      Rejection Remarks *
                    </label>
                    <input
                      id="rejectNotesInput"
                      type="text"
                      value={rejectNotes}
                      onChange={(e) => setRejectNotes(e.target.value)}
                      placeholder="Explain why this player is rejected..."
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="modal-footer">
            <div className="muted">{footerHint}</div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button type="button" className="btn btn-outline" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className={submitBtnClass} disabled={isSaving}>
                {isSaving ? "Saving..." : submitLabel}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
