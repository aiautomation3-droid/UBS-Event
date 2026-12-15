import path from "node:path";
import multer from "multer";
import { ApiError } from "../utils/apiError.js";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf"
]);

const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".pdf"]);

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(file.mimetype) && !ALLOWED_EXTENSIONS.has(ext)) {
    return cb(ApiError.badRequest("Only JPG, PNG, WEBP images or PDF files are allowed"));
  }
  return cb(null, true);
}

/**
 * Keeps uploaded documents strictly in memory until magic bytes are validated,
 * EXIF metadata is stripped, OCR runs, and AES-256-GCM encryption writes them safely to disk.
 */
export const documentUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5 MB max
  }
});

const EXCEL_MIME_TYPES = new Set([
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/csv",
  "application/csv",
  "application/vnd.ms-excel",
  "text/plain"
]);

const EXCEL_EXTENSIONS = new Set([".xlsx", ".csv"]);

function excelFileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  if (ext === ".xls") {
    return cb(
      ApiError.badRequest(
        "Legacy .xls format is not supported. Please save your spreadsheet as .xlsx or .csv."
      )
    );
  }
  if (!EXCEL_EXTENSIONS.has(ext) && !EXCEL_MIME_TYPES.has(file.mimetype)) {
    return cb(ApiError.badRequest("Only .xlsx or .csv spreadsheet files are allowed"));
  }
  return cb(null, true);
}

/**
 * Keeps uploaded Excel/CSV files in memory for validation and bulk student creation.
 */
export const excelUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: excelFileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10 MB max
  }
});
