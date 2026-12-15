import path from "node:path";
import ExcelJS from "exceljs";
import { parseString } from "fast-csv";
import mongoose from "mongoose";
import { EVENT_YEAR, MAX_EVENT_AGE, MIN_EVENT_AGE } from "../../config/eventRules.js";
import { ApiError } from "../../shared/utils/apiError.js";
import {
  generateStudentId,
  getAgeFromYob,
  getCategoryInfo,
  getCounterKey,
  parseCsvCategory
} from "../../shared/utils/categoryHelper.js";
import { School } from "../schools/school.model.js";
import { IdCounter } from "./idCounter.model.js";
import { Student } from "./student.model.js";

const HEADER_ALIASES = new Map([
  ["bib no", "bibNo"],
  ["bib number", "bibNo"],
  ["bib", "bibNo"],
  ["student id", "bibNo"],
  ["studentid", "bibNo"],
  ["athlete id", "bibNo"],
  ["first name", "firstName"],
  ["firstname", "firstName"],
  ["fname", "firstName"],
  ["middle name", "middleName"],
  ["middlename", "middleName"],
  ["mname", "middleName"],
  ["last name", "lastName"],
  ["lastname", "lastName"],
  ["lname", "lastName"],
  ["surname", "lastName"],
  ["student name", "fullName"],
  ["full name", "fullName"],
  ["fullname", "fullName"],
  ["athlete name", "fullName"],
  ["athlete full name", "fullName"],
  ["player name", "fullName"],
  ["name", "fullName"],
  ["year", "yob"],
  ["yob", "yob"],
  ["birth year", "yob"],
  ["year of birth", "yob"],
  ["dob year", "yob"],
  ["dob", "yob"],
  ["gender", "gender"],
  ["sex", "gender"],
  ["category", "category"],
  ["cat", "category"],
  ["category code", "category"],
  ["age group", "category"],
  ["school id", "schoolCode"],
  ["schoolid", "schoolCode"],
  ["school code", "schoolCode"],
  ["schoolcode", "schoolCode"],
  ["school name", "schoolName"],
  ["schoolname", "schoolName"],
  ["school", "schoolName"]
]);

function normalizeWhitespace(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

function normalizeHeaderToken(value) {
  return normalizeWhitespace(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function extractCellText(raw) {
  if (raw === null || raw === undefined) return "";
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return String(raw.getFullYear());
  }
  if (typeof raw === "object") {
    if (Array.isArray(raw.richText)) {
      return normalizeWhitespace(raw.richText.map((part) => part?.text || "").join(""));
    }
    if (raw.result !== undefined) {
      return extractCellText(raw.result);
    }
    if (raw.text !== undefined) {
      return normalizeWhitespace(raw.text);
    }
  }
  return normalizeWhitespace(raw);
}

async function readSpreadsheetRows(buffer, originalName) {
  const ext = path.extname(originalName || "").toLowerCase();

  if (ext === ".csv") {
    const csvRows = await new Promise((resolve, reject) => {
      const parsed = [];
      parseString(buffer.toString("utf8").replace(/^\uFEFF/, ""), { headers: false })
        .on("data", (row) => parsed.push(row.map((cell) => normalizeWhitespace(cell))))
        .on("end", () => resolve(parsed))
        .on("error", reject);
    });
    return csvRows;
  }

  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw ApiError.badRequest(
      "Could not read Excel file. Please ensure it is a valid .xlsx workbook."
    );
  }

  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount === 0) {
    throw ApiError.badRequest("The uploaded Excel workbook has no rows.");
  }

  const rows = [];
  for (let rowIdx = 1; rowIdx <= sheet.rowCount; rowIdx += 1) {
    const row = sheet.getRow(rowIdx);
    const cells = [];
    const maxCol = Math.max(row.cellCount || 0, row.actualCellCount || 0);
    for (let colIdx = 1; colIdx <= maxCol; colIdx += 1) {
      cells.push(extractCellText(row.getCell(colIdx).value));
    }
    rows.push(cells);
  }
  return rows;
}

function detectHeaderRow(rows) {
  const scanLimit = Math.min(rows.length, 15);
  let best = null;

  for (let i = 0; i < scanLimit; i += 1) {
    const row = rows[i] || [];
    const colMap = new Map();
    for (let colIdx = 0; colIdx < row.length; colIdx += 1) {
      const token = normalizeHeaderToken(row[colIdx]);
      const canonical = HEADER_ALIASES.get(token);
      if (canonical && !colMap.has(canonical)) {
        colMap.set(canonical, colIdx);
      }
    }
    const hasNameCol = colMap.has("fullName") || colMap.has("firstName");
    if (colMap.size >= 2 && hasNameCol) {
      best = { headerRowIndex: i, colMap };
      break;
    }
  }

  if (!best) {
    throw ApiError.badRequest(
      "Could not detect column headers. Expected columns such as Student Name (or First Name + Last Name), Year/YOB, Gender or Category, and School Name/School ID."
    );
  }

  return best;
}

function parseYobValue(rawYob) {
  const text = normalizeWhitespace(rawYob);
  if (!text) return null;
  if (/^\d{4}$/.test(text)) {
    return Number.parseInt(text, 10);
  }
  const match = text.match(/\b(19\d{2}|20\d{2})\b/);
  if (match) {
    return Number.parseInt(match[1], 10);
  }
  return null;
}

function parseGenderValue(rawGender, parsedCat, bibNo) {
  const norm = normalizeHeaderToken(rawGender);
  if (["girl", "girls", "g", "female", "f", "w", "woman", "women"].includes(norm)) {
    return "Girl";
  }
  if (["boy", "boys", "b", "male", "m", "man", "men"].includes(norm)) {
    return "Boy";
  }
  if (parsedCat) {
    return parsedCat.categoryId.startsWith("Girl") ? "Girl" : "Boy";
  }
  const upperBib = String(bibNo || "").toUpperCase();
  if (upperBib.startsWith("G")) return "Girl";
  if (upperBib.startsWith("B")) return "Boy";
  return null;
}

async function resolveOrCreateSchool({
  schoolCodeRaw,
  schoolNameRaw,
  fallbackSchool,
  schoolByCode,
  schoolByName,
  counters
}) {
  const schoolCode = normalizeWhitespace(schoolCodeRaw).toUpperCase();
  const schoolName = normalizeWhitespace(schoolNameRaw);

  if (schoolCode && schoolByCode.has(schoolCode)) {
    return { school: schoolByCode.get(schoolCode), created: false };
  }

  const normalizedNameKey = schoolName.toLowerCase();
  if (normalizedNameKey && schoolByName.has(normalizedNameKey)) {
    return { school: schoolByName.get(normalizedNameKey), created: false };
  }

  if (!schoolCode && !schoolName) {
    if (fallbackSchool) {
      return { school: fallbackSchool, created: false };
    }
    return { error: "Missing School ID / School Name (and no default school selected)" };
  }

  if (!schoolName) {
    return { error: `School ID "${schoolCode}" not found in database (School Name is missing)` };
  }

  let finalCode = schoolCode;
  if (!finalCode) {
    do {
      counters.autoSchoolSeq += 1;
      finalCode = `SCH${String(counters.autoSchoolSeq).padStart(3, "0")}`;
    } while (schoolByCode.has(finalCode));
  }

  const createdSchool = await School.create({
    code: finalCode,
    name: schoolName,
    originalName: schoolName,
    area: "Pune",
    spellingStatus: "unverified"
  });
  const leanSchool = createdSchool.toObject();
  schoolByCode.set(finalCode, leanSchool);
  schoolByName.set(normalizedNameKey, leanSchool);
  return { school: leanSchool, created: true };
}

/**
 * Generates an .xlsx template workbook matching the bulk student import schema.
 */
export async function generateBulkTemplateWorkbook() {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Athletics Kids Cup Event Portal";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Bulk Add Students", {
    views: [{ state: "frozen", ySplit: 1 }]
  });

  sheet.columns = [
    { header: "Bib No", key: "bibNo", width: 14 },
    { header: "First Name", key: "firstName", width: 18 },
    { header: "Last Name", key: "lastName", width: 18 },
    { header: "Gender", key: "gender", width: 12 },
    { header: "Year", key: "yob", width: 10 },
    { header: "Category", key: "category", width: 12 },
    { header: "School ID", key: "schoolCode", width: 14 },
    { header: "School Name", key: "schoolName", width: 34 }
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF4F46E5" }
  };
  headerRow.height = 24;

  sheet.addRow({
    bibNo: "",
    firstName: "Aarav",
    lastName: "Sharma",
    gender: "Boy",
    yob: 2015,
    category: "B11",
    schoolCode: "2448",
    schoolName: "JSPM's Cygnet Public School"
  });

  return workbook.xlsx.writeBuffer();
}

/**
 * Parses an uploaded .xlsx or .csv buffer, validates rows against event rules,
 * avoids duplicate Bib Nos, auto-generates missing Bib Nos & UIDs, and bulk inserts students.
 */
export async function bulkImportStudentsFromBuffer({
  buffer,
  originalName,
  userId,
  fallbackSchoolId = null
}) {
  if (!buffer || buffer.length === 0) {
    throw ApiError.badRequest("Uploaded spreadsheet file is empty.");
  }

  const rawRows = await readSpreadsheetRows(buffer, originalName);
  const { headerRowIndex, colMap } = detectHeaderRow(rawRows);

  let fallbackSchool = null;
  if (fallbackSchoolId) {
    if (!mongoose.Types.ObjectId.isValid(fallbackSchoolId)) {
      throw ApiError.badRequest("Invalid fallback school selection.");
    }
    fallbackSchool = await School.findById(fallbackSchoolId).lean();
    if (!fallbackSchool) {
      throw ApiError.notFound("Selected default school not found.");
    }
  }

  const [existingSchools, existingStudents, idCounters] = await Promise.all([
    School.find({}).lean(),
    Student.find({}).select("uid studentId seqNum csvCategory gender yob").lean(),
    IdCounter.find({}).lean()
  ]);

  const schoolByCode = new Map();
  const schoolByName = new Map();
  for (const sc of existingSchools) {
    if (sc.code) schoolByCode.set(String(sc.code).trim().toUpperCase(), sc);
    if (sc.name) schoolByName.set(normalizeWhitespace(sc.name).toLowerCase(), sc);
    if (sc.originalName) {
      schoolByName.set(normalizeWhitespace(sc.originalName).toLowerCase(), sc);
    }
  }

  const existingBibs = new Set();
  const existingUids = new Set();
  const bucketMaxSeq = new Map();
  let maxUidNum = 0;

  for (const c of idCounters) {
    if (c._id === "student-uid") {
      maxUidNum = Math.max(maxUidNum, c.seq || 0);
    } else {
      bucketMaxSeq.set(c._id, Math.max(bucketMaxSeq.get(c._id) || 0, c.seq || 0));
    }
  }

  for (const st of existingStudents) {
    if (st.studentId) existingBibs.add(String(st.studentId).trim().toUpperCase());
    if (st.uid) {
      const upperUid = String(st.uid).trim().toUpperCase();
      existingUids.add(upperUid);
      const uidMatch = upperUid.match(/^STU-(\d+)$/);
      if (uidMatch) {
        maxUidNum = Math.max(maxUidNum, Number.parseInt(uidMatch[1], 10));
      }
    }
    const age = getAgeFromYob(st.yob, EVENT_YEAR);
    if (st.gender && age >= MIN_EVENT_AGE && age <= MAX_EVENT_AGE) {
      const key = getCounterKey(st.gender, age, EVENT_YEAR);
      bucketMaxSeq.set(key, Math.max(bucketMaxSeq.get(key) || 0, st.seqNum || 0));
    }
  }

  const getCell = (row, key) => {
    const idx = colMap.get(key);
    return idx === undefined ? "" : normalizeWhitespace(row[idx] ?? "");
  };

  const docsToInsert = [];
  const skippedRows = [];
  const touchedBuckets = new Set();
  const schoolCounters = { autoSchoolSeq: existingSchools.length };
  let totalDataRows = 0;
  let createdSchoolsCount = 0;

  for (let i = headerRowIndex + 1; i < rawRows.length; i += 1) {
    const row = rawRows[i] || [];
    const hasAnyValue = row.some((cell) => normalizeWhitespace(cell) !== "");
    if (!hasAnyValue) continue;

    totalDataRows += 1;
    const rowNumber = i + 1;

    const rawBib = getCell(row, "bibNo").toUpperCase();
    const firstName = getCell(row, "firstName");
    const middleName = getCell(row, "middleName");
    const lastName = getCell(row, "lastName");
    const explicitFullName = getCell(row, "fullName");
    const fullName =
      firstName || lastName
        ? [firstName, middleName, lastName].filter(Boolean).join(" ")
        : explicitFullName;

    const rawCat = getCell(row, "category").toUpperCase();
    const parsedCat = parseCsvCategory(rawCat);
    const rawGender = getCell(row, "gender");
    const yob = parseYobValue(getCell(row, "yob"));

    if (!fullName) {
      skippedRows.push({
        rowNumber,
        bibNo: rawBib || "-",
        name: "-",
        reason: "Missing student name"
      });
      continue;
    }

    if (!yob) {
      skippedRows.push({
        rowNumber,
        bibNo: rawBib || "-",
        name: fullName,
        reason: "Invalid or missing Year of Birth (YOB)"
      });
      continue;
    }

    const gender = parseGenderValue(rawGender, parsedCat, rawBib);
    if (!gender) {
      skippedRows.push({
        rowNumber,
        bibNo: rawBib || "-",
        name: fullName,
        reason: "Missing Gender (Girl/Boy) or valid Category (e.g. G07, B11)"
      });
      continue;
    }

    const catInfo = getCategoryInfo(gender, yob, EVENT_YEAR);
    if (!catInfo.valid) {
      skippedRows.push({
        rowNumber,
        bibNo: rawBib || "-",
        name: fullName,
        reason: `Age out of range for ${EVENT_YEAR} (must be ${MIN_EVENT_AGE}-${MAX_EVENT_AGE} yrs, got YOB ${yob})`
      });
      continue;
    }

    if (parsedCat && !parsedCat.categoryId.startsWith(gender)) {
      skippedRows.push({
        rowNumber,
        bibNo: rawBib || "-",
        name: fullName,
        reason: `Category "${rawCat}" does not match Gender "${gender}"`
      });
      continue;
    }

    const csvCategory = parsedCat
      ? rawCat
      : `${gender === "Girl" ? "G" : "B"}${String(catInfo.age).padStart(2, "0")}`;

    const schoolRes = await resolveOrCreateSchool({
      schoolCodeRaw: getCell(row, "schoolCode"),
      schoolNameRaw: getCell(row, "schoolName"),
      fallbackSchool,
      schoolByCode,
      schoolByName,
      counters: schoolCounters
    });

    if (schoolRes.error) {
      skippedRows.push({
        rowNumber,
        bibNo: rawBib || "-",
        name: fullName,
        reason: schoolRes.error
      });
      continue;
    }
    if (schoolRes.created) createdSchoolsCount += 1;

    const counterKey = getCounterKey(gender, catInfo.age, EVENT_YEAR);
    let assignedBib = rawBib;
    let seqNum = 1;

    if (assignedBib) {
      if (existingBibs.has(assignedBib)) {
        skippedRows.push({
          rowNumber,
          bibNo: assignedBib,
          name: fullName,
          reason: `Bib No ${assignedBib} already exists`
        });
        continue;
      }
      const trailingMatch = assignedBib.match(/(\d{2,})$/) || assignedBib.match(/(\d+)$/);
      seqNum = trailingMatch ? Math.max(1, Number.parseInt(trailingMatch[1], 10)) : 1;
      existingBibs.add(assignedBib);
      bucketMaxSeq.set(counterKey, Math.max(bucketMaxSeq.get(counterKey) || 0, seqNum));
    } else {
      let candidateSeq = (bucketMaxSeq.get(counterKey) || 0) + 1;
      while (existingBibs.has(generateStudentId(gender, yob, candidateSeq, EVENT_YEAR))) {
        candidateSeq += 1;
      }
      seqNum = candidateSeq;
      assignedBib = generateStudentId(gender, yob, seqNum, EVENT_YEAR);
      existingBibs.add(assignedBib);
      bucketMaxSeq.set(counterKey, seqNum);
    }
    touchedBuckets.add(counterKey);

    let uid = "";
    do {
      maxUidNum += 1;
      uid = `STU-${String(maxUidNum).padStart(4, "0")}`;
    } while (existingUids.has(uid));
    existingUids.add(uid);

    docsToInsert.push({
      uid,
      schoolId: schoolRes.school._id,
      studentId: assignedBib,
      originalStudentId: assignedBib,
      seqNum,
      name: fullName,
      firstName: firstName || fullName.split(" ")[0] || "",
      lastName: lastName || fullName.split(" ").slice(1).join(" "),
      originalName: fullName,
      csvCategory,
      gender,
      yob,
      originalYob: yob,
      isWalkIn: false,
      attendance: "Present",
      status: "pending",
      updatedBy: userId
    });
  }

  if (totalDataRows === 0) {
    throw ApiError.badRequest("The uploaded spreadsheet has no student data rows.");
  }

  if (docsToInsert.length > 0) {
    await Student.insertMany(docsToInsert, { ordered: true });

    const counterOps = [
      {
        updateOne: {
          filter: { _id: "student-uid" },
          update: { $set: { seq: maxUidNum } },
          upsert: true
        }
      },
      ...Array.from(touchedBuckets).map((key) => ({
        updateOne: {
          filter: { _id: key },
          update: { $set: { seq: bucketMaxSeq.get(key) || 1 } },
          upsert: true
        }
      }))
    ];
    await IdCounter.bulkWrite(counterOps);
  }

  return {
    totalRowsRead: totalDataRows,
    addedCount: docsToInsert.length,
    skippedCount: skippedRows.length,
    createdSchoolsCount,
    addedPreview: docsToInsert.slice(0, 25).map((d) => ({
      uid: d.uid,
      studentId: d.studentId,
      name: d.name,
      gender: d.gender,
      yob: d.yob,
      csvCategory: d.csvCategory
    })),
    skippedRows: skippedRows.slice(0, 100)
  };
}
