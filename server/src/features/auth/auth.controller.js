import { env } from "../../config/env.js";
import * as authService from "./auth.service.js";

const REFRESH_COOKIE_NAME = "refreshToken";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? "none" : "lax",
    path: "/api/auth"
  };
}

export async function listLoginSchools(_req, res, next) {
  try {
    const schools = await authService.listLoginSchools();
    res.status(200).json({
      success: true,
      data: { schools }
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, schoolId, schoolCode, password } = req.body || {};
    const result = await authService.login({ email, schoolId, schoolCode, password });

    const isMobileClient =
      req.headers["x-client-type"] === "mobile" || req.body?.clientType === "mobile";

    if (!isMobileClient) {
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, {
        ...getRefreshCookieOptions(),
        maxAge: SEVEN_DAYS_MS
      });
    }

    res.status(200).json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
        ...(isMobileClient ? { refreshToken: result.refreshToken } : {})
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function refresh(req, res, next) {
  try {
    const token = req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE_NAME];
    const result = await authService.refreshSession(token);

    res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
}

export function logout(req, res) {
  const isMobileClient =
    req.headers["x-client-type"] === "mobile" || req.body?.clientType === "mobile";

  if (!isMobileClient) {
    res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
  }

  res.status(200).json({
    success: true,
    message: "Logged out successfully"
  });
}

export async function me(req, res, next) {
  try {
    const user = await authService.getCurrentUser(req.user.id);
    res.status(200).json({
      success: true,
      data: { user }
    });
  } catch (error) {
    next(error);
  }
}
