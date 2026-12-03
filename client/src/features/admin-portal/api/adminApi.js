import { axiosClient } from "../../../shared/api/axiosClient.js";

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

// Overview & Categories
export async function getAdminOverview() {
  const res = await axiosClient.get("/admin/overview");
  return res.data.data;
}

export async function getAdminCategories() {
  const res = await axiosClient.get("/admin/categories");
  return res.data.data;
}

// Name Alerts
export async function getNameAlerts() {
  const res = await axiosClient.get("/admin/alerts/name-changes");
  return res.data.data.alerts;
}

export async function approveNameAlert(uid) {
  const res = await axiosClient.patch(`/admin/alerts/name-changes/${uid}/approve`);
  return res.data.data;
}

export async function revertNameAlert(uid) {
  const res = await axiosClient.patch(`/admin/alerts/name-changes/${uid}/revert`);
  return res.data.data;
}

// Rejected & Absent Students
export async function getRejectedStudents() {
  const res = await axiosClient.get("/admin/students/rejected");
  return res.data.data.students;
}

export async function restoreRejectedStudent(uid) {
  const res = await axiosClient.patch(`/admin/students/${uid}/restore`);
  return res.data.data;
}

export async function getAbsentStudents() {
  const res = await axiosClient.get("/admin/students/absent");
  return res.data.data.students;
}

// Schools & Teacher Onboarding
export async function getAdminSchools(params = {}) {
  const res = await axiosClient.get("/admin/schools", { params });
  return res.data.data.schools;
}

export async function createAdminSchool(payload) {
  const res = await axiosClient.post("/admin/schools", payload);
  return res.data.data;
}

export async function createSchoolTeacher(schoolId, payload) {
  const res = await axiosClient.post(`/admin/schools/${schoolId}/teacher`, payload);
  return res.data.data;
}

export async function applySchoolSpelling(schoolId, approvedName) {
  const res = await axiosClient.patch(`/admin/schools/${schoolId}/apply-spelling`, {
    name: approvedName
  });
  return res.data.data;
}

// Students Directory & CSV Export
export async function getAdminDirectory(params = {}) {
  const res = await axiosClient.get("/admin/students", { params });
  return res.data.data;
}

export async function adminCreateStudent(payload) {
  const res = await axiosClient.post("/admin/students", payload);
  return res.data.data;
}

export async function exportStudentsCsvBlob(params = {}) {
  const res = await axiosClient.get("/admin/students/export", {
    params,
    responseType: "blob"
  });
  return res.data;
}
