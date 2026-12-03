import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useToast } from "../../../shared/components/ui/ToastContext.jsx";
import AbsentPlayersTab from "../components/AbsentPlayersTab.jsx";
import AdminStatsGrid from "../components/AdminStatsGrid.jsx";
import AllStudentsDirectoryTab from "../components/AllStudentsDirectoryTab.jsx";
import CategoriesOverviewTab from "../components/CategoriesOverviewTab.jsx";
import NameAlertsTab from "../components/NameAlertsTab.jsx";
import RejectedPlayersTab from "../components/RejectedPlayersTab.jsx";
import SchoolSpellingTab from "../components/SchoolSpellingTab.jsx";
import { useAdminAlerts } from "../hooks/useAdminAlerts.js";
import { useAdminDirectory } from "../hooks/useAdminDirectory.js";
import { useAdminCategories, useAdminOverview } from "../hooks/useAdminOverview.js";

const VALID_TABS = new Set([
  "directory",
  "schools",
  "categories",
  "alerts",
  "rejected",
  "absent"
]);

export default function AdminDashboardPage() {
  const { tab } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const activeTab = VALID_TABS.has(tab) ? tab : "directory";

  const [dirFilters, setDirFilters] = useState({
    page: 1,
    limit: 25,
    schoolId: "all",
    categoryId: "all",
    status: "all",
    search: ""
  });
  const [debouncedDirSearch, setDebouncedDirSearch] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedDirSearch(dirFilters.search), 250);
    return () => clearTimeout(timer);
  }, [dirFilters.search]);

  const { overviewQuery } = useAdminOverview();
  const overview = overviewQuery.data;

  const { categoriesQuery } = useAdminCategories(activeTab === "categories");

  const {
    nameAlertsQuery,
    rejectedQuery,
    absentQuery,
    schoolsQuery,
    approveNameMutation,
    revertNameMutation,
    restoreRejectedMutation,
    createSchoolMutation,
    createTeacherMutation,
    applySpellingMutation
  } = useAdminAlerts({
    enableAlerts: activeTab === "alerts",
    enableRejected: activeTab === "rejected",
    enableAbsent: activeTab === "absent",
    enableSchools: activeTab === "schools" || activeTab === "directory"
  });

  const { directoryQuery, createStudentMutation, downloadCsv } = useAdminDirectory(
    {
      ...dirFilters,
      search: debouncedDirSearch
    },
    activeTab === "directory"
  );

  function handleTabSwitch(nextTab) {
    navigate(nextTab === "directory" ? "/admin" : `/admin/${nextTab}`);
  }

  async function handleApproveName(uid) {
    try {
      const res = await approveNameMutation.mutateAsync(uid);
      showToast(`Approved name update for ${res.student.name}.`, "success");
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Failed to approve change", "danger");
    }
  }

  async function handleRevertName(uid) {
    try {
      const res = await revertNameMutation.mutateAsync(uid);
      showToast(`Reverted student name back to "${res.student.name}".`, "warning");
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Failed to revert name", "danger");
    }
  }

  async function handleRestoreRejected(uid) {
    try {
      const res = await restoreRejectedMutation.mutateAsync(uid);
      showToast(`${res.student.name} restored to Pending status.`, "info");
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Failed to restore student", "danger");
    }
  }

  async function handleCreateSchool(payload) {
    try {
      const res = await createSchoolMutation.mutateAsync(payload);
      showToast(`School "${res.school.name}" registered in MongoDB.`, "success");
      return true;
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Failed to create school", "danger");
      return false;
    }
  }

  async function handleCreateTeacher({ schoolId, payload }) {
    try {
      const res = await createTeacherMutation.mutateAsync({ schoolId, payload });
      showToast(`Teacher login created (${res.teacher.email}).`, "success");
      return true;
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Failed to create teacher", "danger");
      return false;
    }
  }

  async function handleApplySpelling({ schoolId, approvedName }) {
    try {
      const res = await applySpellingMutation.mutateAsync({ schoolId, approvedName });
      showToast(`Updated official school name to "${res.school.name}".`, "success");
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Failed to apply spelling", "danger");
    }
  }

  async function handleCreateStudent(payload) {
    try {
      const res = await createStudentMutation.mutateAsync(payload);
      showToast(
        `Registered ${res.student.name} (${res.student.studentId}) in MongoDB.`,
        "success"
      );
      return true;
    } catch (err) {
      showToast(err.response?.data?.error?.message || "Failed to register student", "danger");
      return false;
    }
  }

  async function handleExportStudentsCsv() {
    try {
      await downloadCsv({
        schoolId: dirFilters.schoolId,
        categoryId: dirFilters.categoryId,
        status: dirFilters.status,
        search: debouncedDirSearch
      });
      showToast("Exported students to CSV.", "success");
    } catch (err) {
      showToast(err.response?.data?.error?.message || "CSV export failed", "danger");
    }
  }

  const tabs = [
    {
      key: "directory",
      label: "All Students Directory",
      count: overview?.totalStudents ?? 0,
      badgeClass: "badge-info"
    },
    {
      key: "schools",
      label: "Schools & Spelling Checks",
      count: overview?.totalSchools ?? 0,
      badgeClass: "badge-info"
    },
    {
      key: "categories",
      label: "18 Categories Overview"
    },
    {
      key: "alerts",
      label: "Name Change Alerts",
      count: overview?.totalNameEdits ?? 0,
      badgeClass: "badge-danger"
    },
    {
      key: "rejected",
      label: "Rejected Players",
      count: overview?.rejected ?? 0,
      badgeClass: "badge-danger"
    },
    {
      key: "absent",
      label: "Not Coming / Absent",
      count: overview?.absent ?? 0,
      badgeClass: "badge-warning"
    }
  ];

  return (
    <section>
      <AdminStatsGrid overview={overview} />

      <div className="card">
        <div className="tabs">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`tab-btn ${activeTab === t.key ? "active" : ""}`}
              onClick={() => handleTabSwitch(t.key)}
            >
              <span>{t.label}</span>
              {t.count !== undefined && (
                <span className={`badge ${t.badgeClass}`}>{t.count}</span>
              )}
            </button>
          ))}
        </div>

        {activeTab === "directory" && (
          <AllStudentsDirectoryTab
            directoryData={directoryQuery.data}
            schools={schoolsQuery.data}
            filters={dirFilters}
            isLoading={directoryQuery.isLoading}
            isCreating={createStudentMutation.isPending}
            onFiltersChange={setDirFilters}
            onCreateStudent={handleCreateStudent}
            onExportCsv={handleExportStudentsCsv}
          />
        )}

        {activeTab === "schools" && (
          <SchoolSpellingTab
            schools={schoolsQuery.data}
            isLoading={schoolsQuery.isLoading}
            isBusy={
              createSchoolMutation.isPending ||
              createTeacherMutation.isPending ||
              applySpellingMutation.isPending
            }
            onCreateSchool={handleCreateSchool}
            onCreateTeacher={handleCreateTeacher}
            onApplySpelling={handleApplySpelling}
          />
        )}

        {activeTab === "categories" && (
          <CategoriesOverviewTab
            data={categoriesQuery.data}
            isLoading={categoriesQuery.isLoading}
          />
        )}

        {activeTab === "alerts" && (
          <NameAlertsTab
            alerts={nameAlertsQuery.data}
            isLoading={nameAlertsQuery.isLoading}
            isBusy={approveNameMutation.isPending || revertNameMutation.isPending}
            onApprove={handleApproveName}
            onRevert={handleRevertName}
          />
        )}

        {activeTab === "rejected" && (
          <RejectedPlayersTab
            students={rejectedQuery.data}
            isLoading={rejectedQuery.isLoading}
            isBusy={restoreRejectedMutation.isPending}
            onRestore={handleRestoreRejected}
          />
        )}

        {activeTab === "absent" && (
          <AbsentPlayersTab
            students={absentQuery.data}
            isLoading={absentQuery.isLoading}
          />
        )}
      </div>
    </section>
  );
}
