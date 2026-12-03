import { ApiError } from "../utils/apiError.js";

/**
 * Restricts route access to users matching one of the allowed roles.
 */
export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized("Authentication required"));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden("Access denied for this portal"));
    }

    return next();
  };
}
