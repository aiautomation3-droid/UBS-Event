import { axiosClient } from "../../../shared/api/axiosClient.js";

export async function fetchLoginSchoolsRequest() {
  const res = await axiosClient.get("/auth/schools");
  return res.data.data.schools;
}

export async function loginRequest(credentials) {
  const res = await axiosClient.post("/auth/login", {
    ...credentials,
    clientType: "mobile"
  });
  return res.data.data;
}

export async function refreshRequest(refreshToken) {
  const res = await axiosClient.post("/auth/refresh", { refreshToken });
  return res.data.data;
}

export async function logoutRequest() {
  const res = await axiosClient.post("/auth/logout");
  return res.data;
}
