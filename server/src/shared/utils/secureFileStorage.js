import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { env } from "../../config/env.js";
import { DocumentBlob } from "../../features/students/documentBlob.model.js";
import { ApiError } from "./apiError.js";

const ENCRYPTED_MAGIC = Buffer.from("AKC1", "ascii");
const IV_BYTES = 12;
const AUTH_TAG_BYTES = 16;
const MAX_IMAGE_DIMENSION = 1400;

function getAesKey() {
  const raw = String(env.fileEncryptionKey || "").trim();
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex");
  }
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptBuffer(plainBuffer) {
  const key = getAesKey();
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([ENCRYPTED_MAGIC, iv, authTag, encrypted]);
}

export function decryptBuffer(fileBuffer) {
  if (
    fileBuffer.length <= ENCRYPTED_MAGIC.length + IV_BYTES + AUTH_TAG_BYTES ||
    !fileBuffer.subarray(0, ENCRYPTED_MAGIC.length).equals(ENCRYPTED_MAGIC)
  ) {
    // Legacy unencrypted file from before encryption upgrade
    return fileBuffer;
  }

  const ivStart = ENCRYPTED_MAGIC.length;
  const tagStart = ivStart + IV_BYTES;
  const dataStart = tagStart + AUTH_TAG_BYTES;

  const iv = fileBuffer.subarray(ivStart, tagStart);
  const authTag = fileBuffer.subarray(tagStart, dataStart);
  const ciphertext = fileBuffer.subarray(dataStart);

  const decipher = crypto.createDecipheriv("aes-256-gcm", getAesKey(), iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

/**
 * Inspects file magic bytes rather than trusting extension or client Content-Type.
 */
export function detectRealFileType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: "image/jpeg", ext: ".jpg", kind: "image" };
  }

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: "image/png", ext: ".png", kind: "image" };
  }

  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mimeType: "image/webp", ext: ".webp", kind: "image" };
  }

  if (buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
    return { mimeType: "application/pdf", ext: ".pdf", kind: "pdf" };
  }

  return null;
}

/**
 * Strips EXIF/GPS metadata and caps image dimensions before encrypted storage.
 */
export async function sanitizeDocumentBuffer(buffer, realType) {
  if (realType.kind === "pdf") {
    return { cleanBuffer: buffer, mimeType: "application/pdf" };
  }

  try {
    const pipeline = sharp(buffer)
      .rotate()
      .resize({
        width: MAX_IMAGE_DIMENSION,
        height: MAX_IMAGE_DIMENSION,
        fit: "inside",
        withoutEnlargement: true
      });
    if (realType.mimeType === "image/png") {
      return {
        cleanBuffer: await pipeline.png({ compressionLevel: 8 }).toBuffer(),
        mimeType: "image/png"
      };
    }
    if (realType.mimeType === "image/webp") {
      return {
        cleanBuffer: await pipeline.webp({ quality: 82 }).toBuffer(),
        mimeType: "image/webp"
      };
    }
    return {
      cleanBuffer: await pipeline.jpeg({ quality: 82 }).toBuffer(),
      mimeType: "image/jpeg"
    };
  } catch {
    throw ApiError.badRequest("Invalid or corrupted image file");
  }
}

/**
 * Encrypts a sanitized document buffer using AES-256-GCM and stores it on disk and in MongoDB.
 */
export async function saveEncryptedDocument(cleanBuffer) {
  const payload = encryptBuffer(cleanBuffer);
  const storedName = `${Date.now()}-${crypto.randomUUID()}.enc`;
  const absPath = path.resolve(env.uploadDir, storedName);

  // Persist durable encrypted copy in MongoDB so uploads survive ephemeral disks or cross-env testing.
  await DocumentBlob.findOneAndUpdate(
    { storedPath: storedName },
    { storedPath: storedName, data: payload },
    { upsert: true, new: true }
  );

  try {
    await fs.mkdir(env.uploadDir, { recursive: true });
    await fs.writeFile(absPath, payload);
  } catch (err) {
    console.warn("Local upload disk cache write skipped:", err.message);
  }

  return storedName;
}

/**
 * Reads and decrypts an AES-256-GCM .enc document from disk or falls back to MongoDB storage.
 */
export async function readDecryptedDocument(absPath, storedPath = null) {
  try {
    const fileBuffer = await fs.readFile(absPath);
    return decryptBuffer(fileBuffer);
  } catch (err) {
    if (err?.code !== "ENOENT" || !storedPath) {
      throw err;
    }

    const blob = await DocumentBlob.findOne({ storedPath }).lean();
    if (!blob?.data) {
      throw err;
    }

    const rawBuffer = Buffer.isBuffer(blob.data)
      ? blob.data
      : Buffer.from(blob.data.buffer || blob.data);
    const decrypted = decryptBuffer(rawBuffer);

    // Best-effort local disk warm cache
    fs.mkdir(path.dirname(absPath), { recursive: true })
      .then(() => fs.writeFile(absPath, rawBuffer))
      .catch(() => {});

    return decrypted;
  }
}

/**
 * Deletes an encrypted document from both local disk and MongoDB blob storage.
 */
export async function deleteEncryptedDocument(absPath, storedPath = null) {
  if (absPath) {
    await fs.unlink(absPath).catch((err) => {
      if (err.code !== "ENOENT") {
        console.warn("Could not delete old uploaded file:", err.message);
      }
    });
  }
  if (storedPath) {
    await DocumentBlob.deleteOne({ storedPath }).catch((err) => {
      console.warn("Could not delete old MongoDB document blob:", err.message);
    });
  }
}

export async function purgeAllEncryptedBlobs() {
  const result = await DocumentBlob.deleteMany({});
  return result.deletedCount || 0;
}
