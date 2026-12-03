import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { env } from "../../config/env.js";
import { ROLES } from "../../config/eventRules.js";
import { ApiError } from "../../shared/utils/apiError.js";
import { School } from "../schools/school.model.js";
import { User } from "./user.model.js";

function buildTokenPayload(user) {
  const schoolId =
    user.schoolId && typeof user.schoolId === "object"
      ? String(user.schoolId._id)
      : user.schoolId
        ? String(user.schoolId)
        : null;

  return {
    sub: String(user._id),
    role: user.role,
    schoolId
  };
}

function signAccessToken(user) {
  return jwt.sign(buildTokenPayload(user), env.jwt.accessSecret, {
    expiresIn: env.jwt.accessExpiresIn
  });
}

function signRefreshToken(user) {
  return jwt.sign({ sub: String(user._id) }, env.jwt.refreshSecret, {
    expiresIn: env.jwt.refreshExpiresIn
  });
}

export function formatUserResponse(user) {
  const populatedSchool =
    user.role === ROLES.TEACHER && user.schoolId && typeof user.schoolId === "object"
      ? {
          id: String(user.schoolId._id),
          code: user.schoolId.code,
          name: user.schoolId.name,
          area: user.schoolId.area,
          spellingStatus: user.schoolId.spellingStatus
        }
      : null;

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    school: populatedSchool
  };
}

/**
 * Lists schools for the public login school selector dropdown.
 */
export async function listLoginSchools() {
  const schools = await School.find({})
    .select("code name area")
    .sort({ name: 1, code: 1 })
    .lean();

  return schools.map((sc) => ({
    id: String(sc._id),
    code: sc.code,
    name: sc.name,
    area: sc.area
  }));
}

async function loginWithSchool({ schoolId, schoolCode, password }) {
  if (!password) {
    throw ApiError.badRequest("School ID password is required");
  }

  let school = null;
  if (schoolId) {
    if (!mongoose.Types.ObjectId.isValid(schoolId)) {
      throw ApiError.badRequest("Invalid school selection");
    }
    school = await School.findById(schoolId).lean();
  } else if (schoolCode) {
    school = await School.findOne({
      code: String(schoolCode).trim().toUpperCase()
    }).lean();
  }

  if (!school) {
    throw ApiError.unauthorized("Invalid school or School ID");
  }

  let user = await User.findOne({ role: ROLES.TEACHER, schoolId: school._id })
    .select("+passwordHash")
    .populate("schoolId", "code name area spellingStatus");

  if (user && !user.isActive) {
    throw ApiError.unauthorized("User account is unavailable");
  }

  const trimmedPassword = String(password).trim();
  const matchesSchoolCode = trimmedPassword.toUpperCase() === String(school.code).toUpperCase();
  const matchesUserPassword = user ? await user.comparePassword(trimmedPassword) : false;

  if (!matchesSchoolCode && !matchesUserPassword) {
    throw ApiError.unauthorized("Invalid School ID password");
  }

  if (!user) {
    const baseLocal = String(school.code).toLowerCase().replace(/[^a-z0-9-]/g, "");
    let schoolEmail = `${baseLocal}@school.eventportal.in`;
    const emailConflict = await User.exists({ email: schoolEmail });
    if (emailConflict) {
      schoolEmail = `${baseLocal}.${String(school._id).slice(-6)}@school.eventportal.in`;
    }

    const created = await User.create({
      name: `${school.name} Coordinator`,
      email: schoolEmail,
      passwordHash: school.code,
      role: ROLES.TEACHER,
      schoolId: school._id
    });

    user = await User.findById(created._id).populate(
      "schoolId",
      "code name area spellingStatus"
    );
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  return {
    user: formatUserResponse(user),
    accessToken,
    refreshToken
  };
}

/**
 * Authenticates a user by selected school + School ID or email + password and issues tokens.
 */
export async function login({ email, schoolId, schoolCode, password }) {
  if ((schoolId || schoolCode) && !email) {
    return loginWithSchool({ schoolId, schoolCode, password });
  }

  if (!email || !password) {
    throw ApiError.badRequest("Email and password are required");
  }

  const normalizedEmail = String(email).toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail })
    .select("+passwordHash")
    .populate("schoolId", "code name area spellingStatus");

  if (!user || !user.isActive) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  const isPasswordValid = await user.comparePassword(String(password));
  if (!isPasswordValid) {
    throw ApiError.unauthorized("Invalid email or password");
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  return {
    user: formatUserResponse(user),
    accessToken,
    refreshToken
  };
}

/**
 * Issues a new access token from a valid refresh token cookie.
 */
export async function refreshSession(refreshToken) {
  if (!refreshToken) {
    throw ApiError.unauthorized("Refresh token missing");
  }

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, env.jwt.refreshSecret);
  } catch {
    throw ApiError.unauthorized("Invalid or expired refresh token");
  }

  const user = await User.findById(decoded.sub).populate(
    "schoolId",
    "code name area spellingStatus"
  );

  if (!user || !user.isActive) {
    throw ApiError.unauthorized("User account is unavailable");
  }

  const accessToken = signAccessToken(user);
  return {
    user: formatUserResponse(user),
    accessToken
  };
}

/**
 * Fetches the authenticated user's profile with assigned school details (if teacher).
 */
export async function getCurrentUser(userId) {
  const user = await User.findById(userId).populate(
    "schoolId",
    "code name area spellingStatus"
  );

  if (!user || !user.isActive) {
    throw ApiError.unauthorized("User account is unavailable");
  }

  return formatUserResponse(user);
}
