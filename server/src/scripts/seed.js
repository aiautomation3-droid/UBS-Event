import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { parse } from "fast-csv";
import { connectDB } from "../config/db.js";
import { EVENT_YEAR, ROLES } from "../config/eventRules.js";
import {
  getAgeFromYob,
  getCounterKey,
  parseCsvCategory
} from "../shared/utils/categoryHelper.js";
import { User } from "../features/auth/user.model.js";
import { School } from "../features/schools/school.model.js";
import { Student } from "../features/students/student.model.js";
import { IdCounter } from "../features/students/idCounter.model.js";
import { DocumentBlob } from "../features/students/documentBlob.model.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CSV_PATH = path.join(__dirname, "athletes_real_data.csv");

function normalizeWhitespace(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

export async function parseRealCsvRows(csvPath = CSV_PATH) {
  const rows = [];
  await new Promise((resolve, reject) => {
    fs.createReadStream(csvPath)
      .pipe(parse({ headers: true }))
      .on("data", (row) => rows.push(row))
      .on("end", resolve)
      .on("error", reject);
  });
  return rows;
}

export async function runSeed() {
  await connectDB();

  console.log("Clearing old collections (including old storageentries data)...");
  await Promise.all([
    Student.deleteMany({}),
    DocumentBlob.deleteMany({}),
    School.deleteMany({}),
    IdCounter.deleteMany({}),
    User.deleteMany({}),
    mongoose.connection.db.dropCollection("storageentries").catch(() => {})
  ]);

  const rows = await parseRealCsvRows();

  // Preserve first-seen order of unique schools keyed by School ID (or School Name fallback)
  const schoolMap = new Map();
  let schoolSeq = 0;

  for (const row of rows) {
    const rawSchoolName = normalizeWhitespace(row["School Name"]);
    const rawSchoolId = normalizeWhitespace(row["School ID"]);
    if (!rawSchoolName) continue;
    const schoolKey = rawSchoolId || rawSchoolName;
    if (!schoolMap.has(schoolKey)) {
      schoolSeq += 1;
      schoolMap.set(schoolKey, {
        code: rawSchoolId ? `SCH-${rawSchoolId}` : `SCH-${String(schoolSeq).padStart(3, "0")}`,
        name: rawSchoolName,
        originalName: rawSchoolName,
        area: "Pune",
        spellingStatus: "unverified"
      });
    }
  }

  const insertedSchools = await School.insertMany(Array.from(schoolMap.values()));
  const schoolIdByCode = new Map(insertedSchools.map((s) => [s.code, s._id]));
  const schoolIdByName = new Map(insertedSchools.map((s) => [s.name, s._id]));

  const maxSeqByBucket = new Map();
  const studentDocs = [];
  let uidCounter = 0;

  for (const row of rows) {
    uidCounter += 1;
    const csvCategory = normalizeWhitespace(row.Category).toUpperCase();
    const bibNo = normalizeWhitespace(row["Bib No"]).toUpperCase();
    const lastName = normalizeWhitespace(row["Last Name"]);
    const firstName = normalizeWhitespace(row["First Name"]);
    const fullName = `${firstName} ${lastName}`.trim();
    const schoolName = normalizeWhitespace(row["School Name"]);
    const rawSchoolId = normalizeWhitespace(row["School ID"]);
    const yob = Number.parseInt(normalizeWhitespace(row.Year), 10);
    const rawGender = normalizeWhitespace(row.Gender).toUpperCase();
    const gender =
      rawGender === "W" || rawGender === "GIRL" || rawGender === "F"
        ? "Girl"
        : rawGender === "M" || rawGender === "BOY"
          ? "Boy"
          : csvCategory.startsWith("G") || bibNo.startsWith("G")
            ? "Girl"
            : "Boy";
    const nation = normalizeWhitespace(row.Nation).toUpperCase() || "IND";
    const eventCode = normalizeWhitespace(row["Event Code"]).toUpperCase() || "AKC";

    const parsedCat = parseCsvCategory(csvCategory);
    const computedAge = getAgeFromYob(yob, EVENT_YEAR);
    const age =
      computedAge >= 7 && computedAge <= 15
        ? computedAge
        : parsedCat?.age || computedAge;
    const counterKey = getCounterKey(gender, age, EVENT_YEAR);

    const trailingNumMatch = bibNo.match(/(\d{2})$/);
    const parsedSeq = trailingNumMatch ? Number.parseInt(trailingNumMatch[1], 10) : 1;
    const prevMax = maxSeqByBucket.get(counterKey) || 0;
    const seqNum = Math.max(parsedSeq, 1);
    maxSeqByBucket.set(counterKey, Math.max(prevMax, seqNum));

    const resolvedSchoolId =
      (rawSchoolId ? schoolIdByCode.get(`SCH-${rawSchoolId}`) : null) ||
      schoolIdByName.get(schoolName);

    studentDocs.push({
      uid: `STU-${String(uidCounter).padStart(4, "0")}`,
      schoolId: resolvedSchoolId,
      studentId: bibNo,
      originalStudentId: bibNo,
      seqNum,
      name: fullName,
      firstName,
      lastName,
      originalName: fullName,
      csvCategory,
      nation,
      eventCode,
      gender,
      yob,
      originalYob: yob,
      isWalkIn: false,
      attendance: "Present",
      status: "pending"
    });
  }

  await Student.insertMany(studentDocs);

  const counterDocs = [
    { _id: "student-uid", seq: uidCounter },
    ...Array.from(maxSeqByBucket.entries()).map(([key, seq]) => ({ _id: key, seq }))
  ];
  await IdCounter.insertMany(counterDocs);

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@eventportal.in").toLowerCase().trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Admin@1234";
  const teacherEmail = (process.env.SEED_TEACHER_EMAIL || "teacher@eventportal.in").toLowerCase().trim();
  const teacherPassword = process.env.SEED_TEACHER_PASSWORD || "Teacher@1234";

  const [adminPasswordHash, teacherPasswordHash] = await Promise.all([
    bcrypt.hash(adminPassword, 10),
    bcrypt.hash(teacherPassword, 10)
  ]);

  await User.insertMany([
    {
      name: "Event Admin",
      email: adminEmail,
      passwordHash: adminPasswordHash,
      role: ROLES.ADMIN,
      schoolId: null
    },
    {
      name: "School Teacher Coordinator",
      email: teacherEmail,
      passwordHash: teacherPasswordHash,
      role: ROLES.TEACHER,
      schoolId: null
    }
  ]);

  console.log(`Seeded ${insertedSchools.length} real schools from CSV.`);
  console.log(`Seeded ${studentDocs.length} real students from CSV.`);
  console.log(`Seeded ${counterDocs.length} ID counters.`);
  console.log(`Seeded Admin (${adminEmail}) & Teacher (${teacherEmail}).`);

  await mongoose.disconnect();
}

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  runSeed().catch(async (err) => {
    console.error("Seed failed:", err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}
