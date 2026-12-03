import { axiosClient } from "../../../shared/api/axiosClient.js";

export async function loginRequest(credentials) {
  const res = await axiosClient.post("/auth/login", credentials);
  return res.data.data;
}

export async function refreshRequest() {
  const res = await axiosClient.post("/auth/refresh");
  return res.data.data;
}

export async function logoutRequest() {
  const res = await axiosClient.post("/auth/logout");
  return res.data;
}

export async function getMeRequest() {
  const res = await axiosClient.get("/auth/me");
  return res.data.data;
}
