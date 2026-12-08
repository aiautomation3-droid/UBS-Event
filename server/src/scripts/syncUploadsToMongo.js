import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { env } from "../config/env.js";
import { DocumentBlob } from "../features/students/documentBlob.model.js";
import { Student } from "../features/students/student.model.js";

/**
 * Backfills existing local files from UPLOAD_DIR into MongoDB DocumentBlob collection.
 */
async function syncLocalUploadsToMongo() {
  await connectDB();

  const students = await Student.find({
    $or: [
      { "aadhaarDoc.storedPath": { $exists: true, $ne: null } },
      { "idCardDoc.storedPath": { $exists: true, $ne: null } }
    ]
  })
    .select("uid aadhaarDoc.storedPath idCardDoc.storedPath")
    .lean();

  const storedPaths = new Set();
  for (const s of students) {
    if (s.aadhaarDoc?.storedPath) storedPaths.add(s.aadhaarDoc.storedPath);
    if (s.idCardDoc?.storedPath) storedPaths.add(s.idCardDoc.storedPath);
  }

  let synced = 0;
  let alreadyInDb = 0;
  let missingLocally = 0;

  for (const storedPath of storedPaths) {
    const existing = await DocumentBlob.exists({ storedPath });
    if (existing) {
      alreadyInDb += 1;
      continue;
    }

    const absPath = path.resolve(env.uploadDir, storedPath);
    try {
      const data = await fs.readFile(absPath);
      await DocumentBlob.findOneAndUpdate(
        { storedPath },
        { storedPath, data },
        { upsert: true, new: true }
      );
      synced += 1;
      console.log(`Synced to MongoDB: ${storedPath} (${data.length} bytes)`);
    } catch (err) {
      if (err?.code === "ENOENT") {
        missingLocally += 1;
        console.log(`Skipped (not in local uploads): ${storedPath}`);
      } else {
        throw err;
      }
    }
  }

  console.log(
    `Done. Synced: ${synced}, Already in DB: ${alreadyInDb}, Not on local disk: ${missingLocally}`
  );
  await mongoose.disconnect();
}

syncLocalUploadsToMongo().catch((err) => {
  console.error("Sync failed:", err);
  process.exit(1);
});
