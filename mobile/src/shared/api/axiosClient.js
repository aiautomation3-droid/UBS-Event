import { create as createAxios } from "axios";
import { loadRefreshToken, clearRefreshToken } from "../utils/tokenStorage.js";
import { getApiBaseUrl } from "./apiConfig.js";

let accessTokenMemory = null;
let refreshPromise = null;
let authFailureHandler = null;

export function setAccessToken(token) {
  accessTokenMemory = token || null;
}

export function getAccessToken() {
  return accessTokenMemory;
}

export function setAuthFailureHandler(handler) {
  authFailureHandler = typeof handler === "function" ? handler : null;
}

function isAuthEndpoint(url = "") {
  return (
    url.includes("/auth/login") ||
    url.includes("/auth/refresh") ||
    url.includes("/auth/logout") ||
    url.includes("/auth/schools")
  );
}

function getTokenExpMs(token) {
  try {
    const parts = String(token || "").split(".");
    if (parts.length !== 3 || typeof globalThis.atob !== "function") return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const payload = JSON.parse(globalThis.atob(padded));
    return typeof payload?.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function isTokenExpiringSoon(token) {
  if (!token) return true;
  const expMs = getTokenExpMs(token);
  if (expMs === null) return false;
  return expMs <= Date.now() + 15_000;
}

export const axiosClient = createAxios({
  baseURL: getApiBaseUrl(),
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    "x-client-type": "mobile"
  }
});

async function handleUnrecoverableAuth() {
  setAccessToken(null);
  await clearRefreshToken();
  authFailureHandler?.();
}

async function ensureFreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const storedRefresh = await loadRefreshToken();
        if (!storedRefresh) {
          await handleUnrecoverableAuth();
          return null;
        }
        const res = await axiosClient.post("/auth/refresh", {
          refreshToken: storedRefresh
        });
        const newToken = res.data?.data?.accessToken || null;
        if (!newToken) {
          await handleUnrecoverableAuth();
          return null;
        }
        setAccessToken(newToken);
        return newToken;
      } catch (err) {
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          await handleUnrecoverableAuth();
        }
        throw err;
      }
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

axiosClient.interceptors.request.use(async (config) => {
  const reqUrl = config?.url || "";
  if (!isAuthEndpoint(reqUrl)) {
    if (!accessTokenMemory || isTokenExpiringSoon(accessTokenMemory)) {
      try {
        await ensureFreshAccessToken();
      } catch {
        // Unrecoverable auth handled in ensureFreshAccessToken
      }
    }

    if (!accessTokenMemory) {
      return Promise.reject(new Error("Authentication session expired. Please sign in again."));
    }
  }

  if (accessTokenMemory) {
    config.headers.Authorization = `Bearer ${accessTokenMemory}`;
  }
  if (typeof FormData !== "undefined" && config.data instanceof FormData && config.headers) {
    delete config.headers["Content-Type"];
  }
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const reqUrl = originalRequest?.url || "";

    if (status === 401 && !originalRequest?._retry && !isAuthEndpoint(reqUrl)) {
      originalRequest._retry = true;

      try {
        const freshToken = await ensureFreshAccessToken();
        if (freshToken) {
          originalRequest.headers.Authorization = `Bearer ${freshToken}`;
          return axiosClient(originalRequest);
        }
      } catch {
        // Already handled inside ensureFreshAccessToken
      }
    }

    return Promise.reject(error);
  }
);
