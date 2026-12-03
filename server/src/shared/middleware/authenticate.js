import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { ROLES } from "../../config/eventRules.js";
import { User } from "../../features/auth/user.model.js";
import { ApiError } from "../utils/apiError.js";

/**
 * Verifies the Bearer JWT access token and attaches active user context to req.user.
 */
export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    if (!authHeader.startsWith("Bearer ")) {
      throw ApiError.unauthorized("Missing authentication token");
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw ApiError.unauthorized("Missing authentication token");
    }

    const decoded = jwt.verify(token, env.jwt.accessSecret);
    const user = await User.findById(decoded.sub)
      .select("_id name email role schoolId isActive")
      .lean();

    if (!user || !user.isActive) {
      throw ApiError.unauthorized("User account is unavailable");
    }

    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      schoolId: user.schoolId ? String(user.schoolId) : null
    };

    next();
  } catch (error) {
    next(error);
  }
}
