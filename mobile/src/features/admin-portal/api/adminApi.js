import { axiosClient } from "../../../shared/api/axiosClient.js";
import { fetchProtectedDocumentPreview } from "../../../shared/utils/docPreview.js";

export async function getAdminOverview() {
  const res = await axiosClient.get("/admin/overview");
  return res.data.data;
}

export async function getAdminCategories() {
  const res = await axiosClient.get("/admin/categories");
  return res.data.data;
}

export async function listAdminSchools({ spellingStatus = "", search = "" } = {}) {
  const res = await axiosClient.get("/admin/schools", {
    params: {
      ...(spellingStatus ? { spellingStatus } : {}),
      ...(search ? { search } : {})
    }
  });
  return res.data.data.schools;
}

export async function createAdminSchool(payload) {
  const res = await axiosClient.post("/admin/schools", payload);
  return res.data.data;
}

export async function createSchoolTeacher(schoolId, payload) {
  const res = await axiosClient.post(`/admin/schools/${schoolId}/teacher`, payload);
  return res.data.data.teacher;
}

export async function applySchoolSpelling(schoolId, name) {
  const res = await axiosClient.patch(`/admin/schools/${schoolId}/apply-spelling`, {
    ...(name ? { name } : {})
  });
  return res.data.data;
}

export async function listAdminDirectory({
  page = 1,
  limit = 25,
  schoolId = "all",
  status = "all",
  categoryId = "all",
  search = ""
} = {}) {
  const res = await axiosClient.get("/admin/students", {
    params: {
      page,
      limit,
      schoolId,
      status,
      categoryId,
      ...(search ? { search } : {})
    }
  });
  return res.data.data;
}

export async function createAdminStudent(payload) {
  const res = await axiosClient.post("/admin/students", payload);
  return res.data.data.student;
}

export async function listNameChangeAlerts() {
  const res = await axiosClient.get("/admin/alerts/name-changes");
  return res.data.data.alerts;
}

export async function approveNameChange(uid) {
  const res = await axiosClient.patch(`/admin/alerts/name-changes/${uid}/approve`);
  return res.data.data.student;
}

export async function revertNameChange(uid) {
  const res = await axiosClient.patch(`/admin/alerts/name-changes/${uid}/revert`);
  return res.data.data.student;
}

export async function listRejectedStudents() {
  const res = await axiosClient.get("/admin/students/rejected");
  return res.data.data.students;
}

export async function restoreRejectedStudent(uid) {
  const res = await axiosClient.patch(`/admin/students/${uid}/restore`);
  return res.data.data.student;
}

export async function listAbsentStudents() {
  const res = await axiosClient.get("/admin/students/absent");
  return res.data.data.students;
}

function splitCsvLines(text) {
  return String(text || "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "");
}

export async function downloadConfirmedRejectedExcel() {
  try {
    const clientOrigin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : undefined;
    const res = await axiosClient.get("/admin/students/export-excel", {
      params: clientOrigin ? { clientOrigin } : {},
      responseType: "blob"
    });
    return {
      blob:
        res.data instanceof Blob
          ? res.data
          : new Blob([res.data], {
              type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            }),
      fileName: "athletes_confirmed_rejected.xlsx"
    };
  } catch (err) {
    if (err?.response?.status !== 404) {
      throw err;
    }

    const [confirmedRes, rejectedRes] = await Promise.all([
      axiosClient.get("/admin/students/export", {
        params: { status: "confirmed" },
        responseType: "text"
      }),
      axiosClient.get("/admin/students/export", {
        params: { status: "rejected" },
        responseType: "text"
      })
    ]);

    const confirmedLines = splitCsvLines(confirmedRes.data);
    const rejectedLines = splitCsvLines(rejectedRes.data);
    const header =
      confirmedLines[0] ||
      rejectedLines[0] ||
      "UID,BibNo,Name,OriginalName,SchoolCode,SchoolName,Gender,YOB,Category,Status,Reason";
    const rows = [...confirmedLines.slice(1), ...rejectedLines.slice(1)];
    const csvContent = `\uFEFF${[header, ...rows].join("\r\n")}`;

    return {
      blob: new Blob([csvContent], { type: "text/csv;charset=utf-8;" }),
      fileName: "athletes_confirmed_rejected.csv"
    };
  }
}

export async function listAllAdminSchoolStudents(schoolId) {
  const allStudents = [];
  let page = 1;
  let totalPages = 1;

  do {
    const data = await listAdminDirectory({
      page,
      limit: 100,
      schoolId,
      status: "all",
      categoryId: "all",
      search: ""
    });
    if (Array.isArray(data?.students)) {
      allStudents.push(...data.students);
    }
    totalPages = data?.pagination?.totalPages || 1;
    page += 1;
  } while (page <= totalPages);

  return allStudents;
}

export function fetchAdminStudentDocument(uid, docType) {
  return fetchProtectedDocumentPreview(`/admin/students/${uid}/documents/${docType}`);
}
