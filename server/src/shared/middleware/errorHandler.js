import { env } from "../../config/env.js";
import { ApiError } from "../utils/apiError.js";

/**
 * Fallback 404 handler for unmatched routes.
 */
export function notFoundHandler(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Global Express error-handling middleware.
 */
export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || "INTERNAL_SERVER_ERROR";
  let message = err.message || "Something went wrong";
  let details = err.details || null;

  if (err.name === "ValidationError") {
    statusCode = 400;
    code = "VALIDATION_ERROR";
    message = "Validation failed";
    details = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message
    }));
  } else if (err.name === "CastError") {
    statusCode = 400;
    code = "INVALID_ID";
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    code = "DUPLICATE_KEY";
    const fields = Object.keys(err.keyPattern || {});
    message = fields.length
      ? `Duplicate value for field: ${fields.join(", ")}`
      : "Duplicate record exists";
  } else if (err.name === "MulterError") {
    statusCode = 400;
    code = "UPLOAD_ERROR";
    message = err.code === "LIMIT_FILE_SIZE"
      ? "Uploaded file exceeds maximum allowed size (5 MB)"
      : err.message;
  } else if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    statusCode = 401;
    code = "INVALID_TOKEN";
    message = err.name === "TokenExpiredError" ? "Token expired" : "Invalid authentication token";
  }

  if (statusCode >= 500 && !env.isProd) {
    console.error("[Server Error]", err);
  }

  const payload = {
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(!env.isProd && err.stack ? { stack: err.stack } : {})
    }
  };

  res.status(statusCode).json(payload);
}
