import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useToast } from "../../../shared/components/ui/ToastContext.jsx";
import { useAuth } from "../../auth/context/AuthContext.jsx";
import RosterFilters from "../components/RosterFilters.jsx";
import SchoolSpellingCard from "../components/SchoolSpellingCard.jsx";
import SchoolStatsGrid from "../components/SchoolStatsGrid.jsx";
import StudentRosterTable from "../components/StudentRosterTable.jsx";
import StudentVerificationModal from "../components/StudentVerificationModal.jsx";
import TeacherStepper from "../components/TeacherStepper.jsx";
import { useTeacherSchool, useTeacherSchoolsList } from "../hooks/useTeacherSchool.js";
import { useTeacherStudents } from "../hooks/useTeacherStudents.js";

export default function TeacherDashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [selectedSchoolId, setSelectedSchoolId] = useState(user?.school?.id || null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [modalState, setModalState] = useState({
    isOpen: false,
    mode: "edit",
    studentUid: null
  });

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchInput), 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const schoolsListQuery = useTeacherSchoolsList();
  const schoolsList = schoolsListQuery.data || [];

  useEffect(() => {
    if (!selectedSchoolId && schoolsList.length > 0) {
      setSelectedSchoolId(schoolsList[0].id);
    }
  }, [selectedSchoolId, schoolsList]);

  const activeSchoolId = user?.school?.id || selectedSchoolId;
  const { schoolQuery, verifyMutation, flagMutation } = useTeacherSchool(activeSchoolId);
  const {
    studentsQuery,
    createWalkInMutation,
    updateStudentMutation,
    uploadDocMutation,
    deleteDocMutation
  } = useTeacherStudents({
    schoolId: activeSchoolId,
    status: statusFilter,
    categoryId: categoryFilter,
    search: debouncedSearch
  });

  const school = schoolQuery.data?.school;
  const stats = studentsQuery.data?.stats || schoolQuery.data?.stats;
  const students = studentsQuery.data?.students || [];

  const activeStudent =
    modalState.mode === "edit" && modalState.studentUid
      ? students.find((s) => s.uid === modalState.studentUid) || null
      : null;

  async function handleVerifySpelling() {
    try {
      await verifyMutation.mutateAsync();
      showToast(`Confirmed spelling for ${school?.name}`, "success");
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Could not verify spelling", "danger");
    }
  }

  async function handleFlagSpelling(payload) {
    try {
      await flagMutation.mutateAsync(payload);
      showToast("School spelling correction sent to Admin Dashboard.", "warning");
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Could not submit correction", "danger");
    }
  }

  async function handleUploadDocument({ uid, docType, file }) {
    try {
      const result = await uploadDocMutation.mutateAsync({
        uid,
        schoolId: activeSchoolId,
        docType,
        file
      });
      if (result?.autoUpdated) {
        showToast(
          `Aadhaar uploaded! YOB → ${result.autoUpdated.newYob}, ID → ${result.autoUpdated.newStudentId}`,
          "success"
        );
      } else {
        showToast(
          `${docType === "aadhaar" ? "Aadhaar Card" : "School ID Card"} uploaded.`,
          "success"
        );
      }
      return result;
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Document upload failed", "danger");
      return null;
    }
  }

  async function handleDeleteDocument({ uid, docType }) {
    try {
      await deleteDocMutation.mutateAsync({
        uid,
        docType,
        schoolId: activeSchoolId
      });
      showToast("Document removed.", "info");
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Failed to remove document", "danger");
    }
  }

  async function handleSaveStudent({ isCreateMode, uid, payload, pendingFiles }) {
    try {
      let targetUid = uid;

      if (isCreateMode) {
        const created = await createWalkInMutation.mutateAsync({
          schoolId: activeSchoolId,
          name: payload.name,
          gender: payload.gender,
          yob: payload.yob
        });
        targetUid = created.student.uid;

        if (pendingFiles?.aadhaar) {
          await uploadDocMutation.mutateAsync({
            uid: targetUid,
            schoolId: activeSchoolId,
            docType: "aadhaar",
            file: pendingFiles.aadhaar
          });
        }
        if (pendingFiles?.idCard) {
          await uploadDocMutation.mutateAsync({
            uid: targetUid,
            schoolId: activeSchoolId,
            docType: "idCard",
            file: pendingFiles.idCard
          });
        }
      }

      const updated = await updateStudentMutation.mutateAsync({
        uid: targetUid,
        schoolId: activeSchoolId,
        payload
      });
      const savedStudent = updated.student;

      setModalState({ isOpen: false, mode: "edit", studentUid: null });

      if (savedStudent.status === "confirmed") {
        showToast(
          `✓ ${savedStudent.name} (${savedStudent.studentId}) confirmed for event!`,
          "success"
        );
      } else if (savedStudent.status === "absent") {
        showToast(
          `${savedStudent.name} marked Not Coming (${savedStudent.absentReason}).`,
          "warning"
        );
      } else if (savedStudent.status === "rejected") {
        showToast(`${savedStudent.name} rejected — Admin has been notified.`, "danger");
      }

      if (savedStudent.nameChangeSeverity === "major") {
        showToast(
          `Alert: Full name change detected ("${savedStudent.originalName}" → "${savedStudent.name}") — flagged for Admin!`,
          "danger"
        );
      }
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Could not save student", "danger");
    }
  }

  if (schoolQuery.isLoading) {
    return <div className="loading-screen">Loading school verification portal...</div>;
  }

  if (schoolQuery.isError) {
    return (
      <div className="card">
        <div className="error-banner">
          {schoolQuery.error?.response?.data?.error?.message ||
            "Failed to load school details."}
        </div>
      </div>
    );
  }

  const isSavingStudent =
    createWalkInMutation.isPending || updateStudentMutation.isPending;

  return (
    <section>
      <TeacherStepper school={school} stats={stats} />

      <SchoolSpellingCard
        school={school}
        schoolsList={schoolsList}
        selectedSchoolId={activeSchoolId}
        onSelectSchool={(nextId) => {
          setSelectedSchoolId(nextId);
          setStatusFilter("all");
          setCategoryFilter("all");
          setSearchInput("");
        }}
        onVerifySpelling={handleVerifySpelling}
        onFlagSpelling={handleFlagSpelling}
        isUpdating={verifyMutation.isPending || flagMutation.isPending}
      />

      <SchoolStatsGrid stats={stats} />

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">
              {school?.name} — Participating Students ({students.length})
            </div>
            <div className="muted">
              Click &ldquo;Details&rdquo; next to any student to edit details, upload Aadhaar/ID,
              confirm, mark absent, or reject.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setModalState({ isOpen: true, mode: "create", studentUid: null })}
          >
            <Plus size={14} />
            Add Walk-in Student
          </button>
        </div>

        <RosterFilters
          stats={stats}
          statusFilter={statusFilter}
          categoryFilter={categoryFilter}
          searchInput={searchInput}
          onStatusChange={setStatusFilter}
          onCategoryChange={setCategoryFilter}
          onSearchChange={setSearchInput}
        />

        <StudentRosterTable
          students={students}
          isLoading={studentsQuery.isLoading}
          onSelectStudent={(s) =>
            setModalState({ isOpen: true, mode: "edit", studentUid: s.uid })
          }
        />
      </div>

      <StudentVerificationModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        student={activeStudent}
        school={school}
        isSaving={isSavingStudent}
        isUploadingDoc={uploadDocMutation.isPending || deleteDocMutation.isPending}
        onClose={() => setModalState({ isOpen: false, mode: "edit", studentUid: null })}
        onSaveStudent={handleSaveStudent}
        onUploadDocument={handleUploadDocument}
        onDeleteDocument={handleDeleteDocument}
      />
    </section>
  );
}
