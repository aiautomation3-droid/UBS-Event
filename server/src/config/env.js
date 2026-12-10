import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const serverRoot = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(serverRoot, ".env") });

const nodeEnv = process.env.NODE_ENV || "development";
const isProd = nodeEnv === "production";

function requireEnv(name, devFallback) {
  const value = process.env[name];
  if (value && value.trim() !== "") {
    return value.trim();
  }
  if (isProd) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return devFallback;
}

const port = Number(process.env.PORT || 5000);
const rawEventYear = Number(process.env.EVENT_YEAR || 2026);
// Guard against stale EVENT_YEAR=2025 env var from the previous season when running the 2026 event.
const eventYear = rawEventYear === 2025 ? 2026 : rawEventYear;

if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`Invalid PORT value: ${process.env.PORT}`);
}

if (!Number.isInteger(eventYear) || eventYear < 2000 || eventYear > 2100) {
  throw new Error(`Invalid EVENT_YEAR value: ${process.env.EVENT_YEAR}`);
}

export const env = Object.freeze({
  nodeEnv,
  isProd,
  port,
  eventYear,
  serverRoot,
  mongoUri: requireEnv("MONGO_URI", "mongodb://127.0.0.1:27017/inter_school_event"),
  clientUrl: requireEnv("CLIENT_URL", "http://localhost:5173"),
  uploadDir: path.resolve(serverRoot, process.env.UPLOAD_DIR || "uploads"),
  fileEncryptionKey: requireEnv(
    "FILE_ENCRYPTION_KEY",
    "a4f8c92b7e13d04f6b298e5173c0d49a8e27f61b05c93d4a7e82b15f6c09d3e4"
  ),
  jwt: Object.freeze({
    accessSecret: requireEnv("JWT_ACCESS_SECRET", "dev_access_secret_inter_school_event_2026_change_me"),
    refreshSecret: requireEnv("JWT_REFRESH_SECRET", "dev_refresh_secret_inter_school_event_2026_change_me"),
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d"
  })
});
