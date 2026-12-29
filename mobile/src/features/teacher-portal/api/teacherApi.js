import { Platform } from "react-native";
import { axiosClient } from "../../../shared/api/axiosClient.js";
import { fetchProtectedDocumentPreview } from "../../../shared/utils/docPreview.js";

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

async function appendUploadAsset(form, asset, fallbackPrefix = "doc") {
  if (Platform.OS === "web") {
    if (asset.file) {
      form.append("file", asset.file);
      return;
    }
    const fileResp = await fetch(asset.uri);
    const blob = await fileResp.blob();
    const ext = (asset.mimeType || blob.type || "image/jpeg").split("/")[1] || "jpg";
    const fileName =
      asset.fileName || asset.name || `${fallbackPrefix}-${Date.now()}.${ext}`;
    form.append("file", blob, fileName);
    return;
  }

  form.append("file", {
    uri: asset.uri,
    name: asset.fileName || asset.name || `${fallbackPrefix}-${Date.now()}.jpg`,
    type: asset.mimeType || "image/jpeg"
  });
}

export async function uploadStudentDocument(
  uid,
  { schoolId = null, docType, asset, detectedYob, candidateName }
) {
  const form = new FormData();
  if (schoolId) form.append("schoolId", schoolId);
  form.append("docType", docType);
  if (candidateName) form.append("candidateName", String(candidateName).trim());
  if (detectedYob !== undefined && detectedYob !== null && detectedYob !== "") {
    form.append("detectedYob", String(detectedYob));
  }

  await appendUploadAsset(form, asset, docType);

  const res = await axiosClient.post(`/teacher/students/${uid}/documents`, form, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return res.data.data;
}

export async function replaceTeacherStudent(
  uid,
  { schoolId = null, reason, name, gender, yob, asset }
) {
  const form = new FormData();
  if (schoolId) form.append("schoolId", schoolId);
  form.append("reason", String(reason || "").trim());
  form.append("name", String(name || "").trim());
  if (gender) form.append("gender", String(gender).trim());
  form.append("yob", String(yob ?? "").trim());

  await appendUploadAsset(form, asset, "aadhaar");

  const res = await axiosClient.post(`/teacher/students/${uid}/replace`, form, {
    headers: { "Content-Type": "multipart/form-data" }
  });
  return res.data.data;
}

export async function deleteStudentDocument(uid, docType, schoolId = null) {
  const res = await axiosClient.delete(`/teacher/students/${uid}/documents/${docType}`, {
    params: schoolId ? { schoolId } : {}
  });
  return res.data.data;
}

export function fetchTeacherStudentDocument(uid, docType, schoolId = null) {
  return fetchProtectedDocumentPreview(
    `/teacher/students/${uid}/documents/${docType}`,
    schoolId ? { schoolId } : {}
  );
}
