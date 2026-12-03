import { axiosClient } from "../../../shared/api/axiosClient.js";

export async function listTeacherSchools(search = "") {
  const res = await axiosClient.get("/teacher/school/list", {
    params: search ? { search } : {}
  });
  return res.data.data.schools;
}

export async function getTeacherSchool(schoolId = null) {
  const res = await axiosClient.get("/teacher/school", {
    params: schoolId ? { schoolId } : {}
  });
  return res.data.data;
}

export async function verifySchoolSpelling(schoolId = null) {
  const res = await axiosClient.patch("/teacher/school/verify-spelling", {
    ...(schoolId ? { schoolId } : {})
  });
  return res.data.data;
}

export async function flagSchoolSpelling(payload) {
  const res = await axiosClient.patch("/teacher/school/flag-spelling", payload);
  return res.data.data;
}

export async function listTeacherStudents({
  schoolId = null,
  status = "all",
  categoryId = "all",
  search = ""
} = {}) {
  const res = await axiosClient.get("/teacher/students", {
    params: {
      ...(schoolId ? { schoolId } : {}),
      status,
      categoryId,
      search
    }
  });
  return res.data.data;
}

export async function createWalkInStudent(payload) {
  const res = await axiosClient.post("/teacher/students", payload);
  return res.data.data;
}

export async function updateTeacherStudent(uid, payload, schoolId = null) {
  const res = await axiosClient.put(`/teacher/students/${uid}`, {
    ...payload,
    ...(schoolId ? { schoolId } : {})
  });
  return res.data.data;
}

export async function uploadStudentDocument(uid, { schoolId = null, docType, file, detectedYob }) {
  const form = new FormData();
  if (schoolId) form.append("schoolId", schoolId);
  form.append("docType", docType);
  if (detectedYob !== undefined && detectedYob !== null && detectedYob !== "") {
    form.append("detectedYob", String(detectedYob));
  }
  form.append("file", file);

  const res = await axiosClient.post(`/teacher/students/${uid}/documents`, form, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return res.data.data;
}

export async function fetchStudentDocumentBlob(uid, docType, schoolId = null) {
  const res = await axiosClient.get(`/teacher/students/${uid}/documents/${docType}`, {
    params: schoolId ? { schoolId } : {},
    responseType: "blob"
  });
  return res.data;
}

export async function deleteStudentDocument(uid, docType, schoolId = null) {
  const res = await axiosClient.delete(`/teacher/students/${uid}/documents/${docType}`, {
    params: schoolId ? { schoolId } : {}
  });
  return res.data.data;
}
