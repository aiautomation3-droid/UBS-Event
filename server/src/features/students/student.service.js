import fs from "node:fs/promises";
import path from "node:path";
import { env } from "../../config/env.js";
import {
  ALL_18_CATEGORIES,
  ATTENDANCE_VALUES,
  EVENT_YEAR,
  GENDERS,
  MAX_YOB,
  MIN_YOB,
  STUDENT_STATUSES
} from "../../config/eventRules.js";
import { ApiError } from "../../shared/utils/apiError.js";
import {
  generateStudentId,
  getAgeFromYob,
  getCategoryInfo,
  getCounterKey,
  resolveEffectiveCategoryInfo
} from "../../shared/utils/categoryHelper.js";
import { classifyNameChange } from "../../shared/utils/levenshtein.js";
import { verifyDocumentAgainstStudent } from "../../shared/utils/documentVerifier.js";
import {
  deleteEncryptedDocument,
  detectRealFileType,
  purgeAllEncryptedBlobs,
  readDecryptedDocument,
  sanitizeDocumentBuffer,
  saveEncryptedDocument
} from "../../shared/utils/secureFileStorage.js";
import { School } from "../schools/school.model.js";
import { getSchoolStats } from "../schools/school.service.js";
import { IdCounter } from "./idCounter.model.js";
import { Student } from "./student.model.js";

export function applyCategoryFilter(filter, categoryId) {
  if (!categoryId || categoryId === "all") return;
  const bracket = ALL_18_CATEGORIES.find((c) => c.id === categoryId);
  if (!bracket) {
    throw ApiError.badRequest(`Invalid category filter: ${categoryId}`);
  }
  const csvCode = `${bracket.gender === "Girl" ? "G" : "B"}${String(bracket.bracketKey).padStart(2, "0")}`;
  const yobRange = {
    $gte: EVENT_YEAR - bracket.maxAge,
    $lte: EVENT_YEAR - bracket.minAge
  };

  filter.$and = [
    ...(filter.$and || []),
    {
      $or: [
        { csvCategory: csvCode },
        {
          csvCategory: { $in: [null, ""] },
          gender: bracket.gender,
          yob: yobRange
        }
      ]
    }
  ];
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sanitizeDocMeta(doc, uid, docType, docUrlBase = "/api/teacher/students") {
  if (!doc) return null;
  return {
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    ...(docType === "aadhaar" ? { detectedYob: doc.detectedYob } : {}),
    verification: doc.verification || null,
    uploadedAt: doc.uploadedAt,
    url: `${docUrlBase}/${uid}/documents/${docType}`
  };
}

export function formatStudentResponse(doc, { docUrlBase = "/api/teacher/students" } = {}) {
  const s = typeof doc.toObject === "function" ? doc.toObject() : doc;
  const category = resolveEffectiveCategoryInfo(s, EVENT_YEAR);
  const populatedSchool =
    s.schoolId && typeof s.schoolId === "object" && s.schoolId._id
      ? {
          id: String(s.schoolId._id),
          code: s.schoolId.code,
          name: s.schoolId.name,
          area: s.schoolId.area
        }
      : null;

  return {
    id: String(s._id),
    uid: s.uid,
    schoolId: populatedSchool ? populatedSchool.id : String(s.schoolId),
    ...(populatedSchool ? { school: populatedSchool } : {}),
    studentId: s.studentId,
    originalStudentId: s.originalStudentId,
    seqNum: s.seqNum,
    name: s.name,
    firstName: s.firstName || "",
    lastName: s.lastName || "",
    originalName: s.originalName,
    csvCategory: s.csvCategory || "",
    nation: s.nation || "IND",
    eventCode: s.eventCode || "AKC",
    gender: s.gender,
    yob: s.yob,
    originalYob: s.originalYob,
    age: category.age,
    category,
    isWalkIn: Boolean(s.isWalkIn),
    attendance: s.attendance,
    status: s.status,
    absentReason: s.absentReason,
    absentNotes: s.absentNotes,
    rejectReason: s.rejectReason,
    rejectNotes: s.rejectNotes,
    nameChangeSeverity: s.nameChangeSeverity,
    nameSimilarity: s.nameSimilarity,
    nameChangeResolved: Boolean(s.nameChangeResolved),
    isReplaced: Boolean(s.isReplaced),
    replacementReason: s.replacementReason || "",
    replacedAt: s.replacedAt || null,
    documents: {
      aadhaar: sanitizeDocMeta(s.aadhaarDoc, s.uid, "aadhaar", docUrlBase),
      idCard: sanitizeDocMeta(s.idCardDoc, s.uid, "idCard", docUrlBase)
    },
    updatedAt: s.updatedAt,
    createdAt: s.createdAt
  };
}

async function deleteStoredFileIfExists(storedPath) {
  if (!storedPath) return;
  const absPath = path.resolve(env.uploadDir, storedPath);
  if (!absPath.startsWith(path.resolve(env.uploadDir))) return;
  await deleteEncryptedDocument(absPath, storedPath);
}

async function readStudentDocumentResult(student, docType) {
  const doc = docType === "aadhaar" ? student.aadhaarDoc : student.idCardDoc;
  if (!doc?.storedPath) {
    throw ApiError.notFound("Document not uploaded");
  }

  const absPath = path.resolve(env.uploadDir, doc.storedPath);
  if (!absPath.startsWith(path.resolve(env.uploadDir))) {
    throw ApiError.forbidden("Invalid document path");
  }

  let buffer;
  try {
    buffer = await readDecryptedDocument(absPath, doc.storedPath);
  } catch (err) {
    if (err?.code === "ENOENT") {
      throw ApiError.notFound("Document file not found in storage");
    }
    throw ApiError.badRequest("Could not decrypt document");
  }

  return {
    buffer,
    mimeType: doc.mimeType,
    fileName: doc.fileName
  };
}

function validateYob(yobValue) {
  const yob = Number(yobValue);
  if (!Number.isInteger(yob) || yob < MIN_YOB || yob > MAX_YOB) {
    throw ApiError.badRequest(`Year of Birth must be an integer between ${MIN_YOB} and ${MAX_YOB}`);
  }
  return yob;
}

/**
 * Lists students belonging exclusively to the teacher's assigned school.
 */
export async function listTeacherStudents(schoolId, { status = "all", categoryId = "all", search = "" } = {}) {
  const filter = { schoolId };

  if (status && status !== "all") {
    if (!STUDENT_STATUSES.includes(status)) {
      throw ApiError.badRequest(`Invalid status filter: ${status}`);
    }
    filter.status = status;
  }

  if (categoryId && categoryId !== "all") {
    applyCategoryFilter(filter, categoryId);
  }

  const trimmedSearch = String(search || "").trim();
  if (trimmedSearch) {
    const regex = new RegExp(escapeRegex(trimmedSearch), "i");
    filter.$or = [{ name: regex }, { studentId: regex }, { uid: regex }];
  }

  const [students, stats] = await Promise.all([
    Student.find(filter).sort({ isWalkIn: -1, uid: 1 }).lean(),
    getSchoolStats(schoolId)
  ]);

  return {
    students: students.map(formatStudentResponse),
    stats
  };
}

/**
 * Registers a walk-in student under the teacher's assigned school with atomic IDs.
 */
export async function createWalkInStudent({ schoolId, userId, payload = {} }) {
  const name = String(payload.name || "New Student").trim();
  if (!name) {
    throw ApiError.badRequest("Student name cannot be empty");
  }

  const gender = payload.gender || "Girl";
  if (!GENDERS.includes(gender)) {
    throw ApiError.badRequest("Gender must be Girl or Boy");
  }

  const yob = validateYob(payload.yob ?? 2016);
  const age = getAgeFromYob(yob, EVENT_YEAR);

  const uidSeq = await IdCounter.getNextSeq("student-uid");
  const uid = `STU-${String(uidSeq).padStart(4, "0")}`;

  const seqNum = await IdCounter.getNextSeq(getCounterKey(gender, age, EVENT_YEAR));
  const studentId = generateStudentId(gender, yob, seqNum, EVENT_YEAR);

  const created = await Student.create({
    uid,
    schoolId,
    studentId,
    originalStudentId: studentId,
    seqNum,
    name,
    originalName: name,
    gender,
    yob,
    originalYob: yob,
    isWalkIn: true,
    attendance: "Present",
    status: "pending",
    updatedBy: userId
  });

  const stats = await getSchoolStats(schoolId);
  return {
    student: formatStudentResponse(created),
    stats
  };
}

/**
 * Updates, verifies, marks absent, or rejects a student scoped to the teacher's school.
 */
export async function updateTeacherStudent({ schoolId, userId, uid, payload = {} }) {
  const student = await Student.findOne({ uid: String(uid).toUpperCase(), schoolId });
  if (!student) {
    throw ApiError.notFound("Student not found in your school");
  }

  const trimmedName = String(payload.name ?? student.name).trim();
  if (!trimmedName) {
    throw ApiError.badRequest("Student name cannot be empty");
  }

  const gender = payload.gender ?? student.gender;
  if (!GENDERS.includes(gender)) {
    throw ApiError.badRequest("Gender must be Girl or Boy");
  }

  const yob = validateYob(payload.yob ?? student.yob);
  const nextStatus = payload.status || "confirmed";
  if (!STUDENT_STATUSES.includes(nextStatus)) {
    throw ApiError.badRequest(`Invalid status: ${nextStatus}`);
  }

  let attendance = payload.attendance ?? student.attendance;
  if (!ATTENDANCE_VALUES.includes(attendance)) {
    throw ApiError.badRequest("Attendance must be Present or Absent");
  }

  if (nextStatus === "confirmed") {
    const category = getCategoryInfo(gender, yob, EVENT_YEAR);
    if (!category.valid) {
      throw ApiError.badRequest(
        "Age is outside 6–15 years. Fix YOB or reject player for age mismatch."
      );
    }
    if (!student.aadhaarDoc?.storedPath && !student.idCardDoc?.storedPath) {
      throw ApiError.badRequest(
        "Please upload either Aadhaar Card or School ID Card before confirming."
      );
    }

    const uploadedDocs = [
      { key: "aadhaar", label: "Aadhaar Card", doc: student.aadhaarDoc },
      { key: "idCard", label: "School ID Card", doc: student.idCardDoc }
    ].filter((item) => item.doc?.storedPath);

    const nameEditedNow =
      trimmedName.toLowerCase() !== String(student.name || "").trim().toLowerCase();
    const nameEditedFromOriginal =
      trimmedName.toLowerCase() !==
      String(student.originalName || student.name || "").trim().toLowerCase();

    for (const item of uploadedDocs) {
      if (item.doc.verification?.status !== "matched" || nameEditedNow) {
        const absPath = path.resolve(env.uploadDir, item.doc.storedPath);
        if (absPath.startsWith(path.resolve(env.uploadDir))) {
          try {
            const decryptedBuffer = await readDecryptedDocument(absPath, item.doc.storedPath);
            const realType = detectRealFileType(decryptedBuffer);
            if (realType) {
              const freshVer = await verifyDocumentAgainstStudent({
                buffer: decryptedBuffer,
                realType,
                docType: item.key,
                student,
                candidateNames: [trimmedName]
              });
              item.doc.verification = {
                status: freshVer.status,
                extractedName: freshVer.extractedName,
                nameSimilarity: freshVer.nameSimilarity,
                mismatchReason: freshVer.mismatchReason,
                checkedAt: freshVer.checkedAt
              };
              student.markModified(item.key === "aadhaar" ? "aadhaarDoc" : "idCardDoc");
            }
          } catch (reverifyErr) {
            console.warn("Document re-verification warning:", reverifyErr?.message || reverifyErr);
            item.doc.verification = {
              status: "unreadable",
              extractedName: "",
              nameSimilarity: 0,
              mismatchReason: `Could not re-verify ${item.label} against "${trimmedName}". Please re-upload a clear ${item.label}.`,
              checkedAt: new Date()
            };
            student.markModified(item.key === "aadhaar" ? "aadhaarDoc" : "idCardDoc");
          }
        }
      }
    }

    const hasMatchedDoc = uploadedDocs.some(
      (item) => item.doc.verification?.status === "matched"
    );
    const failedDoc = uploadedDocs.find(
      (item) => item.doc.verification && item.doc.verification.status !== "matched"
    );

    if (!hasMatchedDoc && !nameEditedNow && !nameEditedFromOriginal) {
      await student.save();
      throw ApiError.badRequest(
        failedDoc?.doc?.verification?.mismatchReason ||
          "Document verification is required. Please re-upload a clear Aadhaar Card or School ID Card matching the student's name."
      );
    }
    attendance = "Present";
    student.absentReason = "";
    student.absentNotes = "";
    student.rejectReason = "";
    student.rejectNotes = "";
  } else if (nextStatus === "absent") {
    const reason = String(payload.absentReason || "").trim();
    if (!reason) {
      throw ApiError.badRequest("Reason for Not Coming is required");
    }
    attendance = "Absent";
    student.absentReason = reason;
    student.absentNotes = String(payload.absentNotes || "").trim();
    student.rejectReason = "";
    student.rejectNotes = "";
  } else if (nextStatus === "rejected") {
    const reason = String(payload.rejectReason || "").trim();
    if (!reason) {
      throw ApiError.badRequest("Rejection reason is required");
    }
    student.rejectReason = reason;
    student.rejectNotes = String(payload.rejectNotes || "").trim() || reason;
    student.absentReason = "";
    student.absentNotes = "";
  }

  const nameDiff = classifyNameChange(student.originalName, trimmedName);
  const nameActuallyChanged = trimmedName !== student.name;

  student.name = trimmedName;
  student.gender = gender;
  student.yob = yob;
  student.attendance = attendance;
  student.status = nextStatus;
  student.nameChangeSeverity = nameDiff.severity;
  student.nameSimilarity = nameDiff.similarity;

  if (nameDiff.severity === "major" && nameActuallyChanged) {
    student.nameChangeResolved = false;
  } else if (nameDiff.severity === "none") {
    student.nameChangeResolved = false;
  }

  student.updatedBy = userId;
  await student.save();

  const stats = await getSchoolStats(schoolId);
  return {
    student: formatStudentResponse(student),
    stats
  };
}

/**
 * Uploads Aadhaar or School ID Card for a student and optionally auto-updates YOB from Aadhaar.
 */
export async function uploadStudentDocument({
  schoolId,
  userId,
  uid,
  docType,
  file,
  detectedYobInput,
  candidateName
}) {
  if (!["aadhaar", "idCard"].includes(docType)) {
    throw ApiError.badRequest("Document type must be 'aadhaar' or 'idCard'");
  }

  if (!file?.buffer?.length) {
    throw ApiError.badRequest("Document file is required");
  }

  const realType = detectRealFileType(file.buffer);
  if (!realType) {
    throw ApiError.badRequest(
      "Unsupported or corrupted file. Only real JPG, PNG, WEBP, or PDF files are allowed."
    );
  }

  const student = await Student.findOne({ uid: String(uid).toUpperCase(), schoolId });
  if (!student) {
    throw ApiError.notFound("Student not found in your school");
  }

  const trimmedCandidate = String(candidateName || "").trim();
  const verification = await verifyDocumentAgainstStudent({
    buffer: file.buffer,
    realType,
    docType,
    student,
    candidateNames: trimmedCandidate ? [trimmedCandidate] : []
  });

  const { cleanBuffer, mimeType: cleanMimeType } = await sanitizeDocumentBuffer(
    file.buffer,
    realType
  );
  const storedName = await saveEncryptedDocument(cleanBuffer);

  const verificationPayload = {
    status: verification.status,
    extractedName: verification.extractedName,
    nameSimilarity: verification.nameSimilarity,
    mismatchReason: verification.mismatchReason,
    checkedAt: verification.checkedAt
  };

  let autoUpdated = null;

  try {
    if (docType === "aadhaar") {
      await deleteStoredFileIfExists(student.aadhaarDoc?.storedPath);

      let detectedYob = null;
      if (detectedYobInput !== undefined && detectedYobInput !== null && detectedYobInput !== "") {
        detectedYob = validateYob(detectedYobInput);
      } else if (
        verification.detectedYob &&
        verification.detectedYob >= MIN_YOB &&
        verification.detectedYob <= MAX_YOB
      ) {
        detectedYob = verification.detectedYob;
      } else {
        const match = String(file.originalname || "").match(/(200[7-9]|201[0-9]|202[0-2])/);
        if (match) {
          detectedYob = Number(match[1]);
        }
      }

      student.aadhaarDoc = {
        fileName: file.originalname,
        storedPath: storedName,
        mimeType: cleanMimeType,
        detectedYob,
        verification: verificationPayload,
        uploadedAt: new Date()
      };

      if (
        verification.status === "matched" &&
        detectedYob &&
        detectedYob !== student.yob
      ) {
        const oldYob = student.yob;
        student.yob = detectedYob;

        autoUpdated = {
          oldYob,
          newYob: detectedYob,
          oldStudentId: student.studentId,
          newStudentId: student.studentId
        };
      }
    } else {
      await deleteStoredFileIfExists(student.idCardDoc?.storedPath);
      student.idCardDoc = {
        fileName: file.originalname,
        storedPath: storedName,
        mimeType: cleanMimeType,
        detectedYob: verification.detectedYob || null,
        verification: verificationPayload,
        uploadedAt: new Date()
      };
    }

    student.updatedBy = userId;
    await student.save();
  } catch (err) {
    await deleteStoredFileIfExists(storedName);
    throw err;
  }

  return {
    student: formatStudentResponse(student),
    autoUpdated,
    verification: verificationPayload
  };
}

/**
 * Replaces an athlete with another eligible student under the same Bib No.,
 * saving the replacement reason, name, YOB, and new Aadhaar Card.
 */
export async function replaceTeacherStudent({
  schoolId,
  userId,
  uid,
  reason,
  name,
  gender,
  yob,
  file
}) {
  const trimmedReason = String(reason || "").trim();
  if (!trimmedReason) {
    throw ApiError.badRequest("Replacement reason is required");
  }

  const trimmedName = String(name || "").trim();
  if (!trimmedName) {
    throw ApiError.badRequest("Replacement student name is required");
  }

  const validYob = validateYob(yob);

  if (!file?.buffer?.length) {
    throw ApiError.badRequest("Replacement student's Aadhaar Card file is required");
  }

  const realType = detectRealFileType(file.buffer);
  if (!realType) {
    throw ApiError.badRequest(
      "Unsupported or corrupted file. Only real JPG, PNG, WEBP, or PDF files are allowed."
    );
  }

  const student = await Student.findOne({ uid: String(uid).toUpperCase(), schoolId });
  if (!student) {
    throw ApiError.notFound("Student not found in your school");
  }

  const nextGender = gender || student.gender;
  if (!GENDERS.includes(nextGender)) {
    throw ApiError.badRequest("Gender must be Girl or Boy");
  }

  const category = getCategoryInfo(nextGender, validYob, EVENT_YEAR);
  if (!category.valid) {
    throw ApiError.badRequest(
      `Replacement athlete must be aged 7–15 years (YOB ${EVENT_YEAR - 15}–${EVENT_YEAR - 7}).`
    );
  }

  const verification = await verifyDocumentAgainstStudent({
    buffer: file.buffer,
    realType,
    docType: "aadhaar",
    student,
    candidateNames: [trimmedName]
  });

  const { cleanBuffer, mimeType: cleanMimeType } = await sanitizeDocumentBuffer(
    file.buffer,
    realType
  );
  const storedName = await saveEncryptedDocument(cleanBuffer);

  const verificationPayload = {
    status: verification.status,
    extractedName: verification.extractedName,
    nameSimilarity: verification.nameSimilarity,
    mismatchReason: verification.mismatchReason,
    checkedAt: verification.checkedAt
  };

  try {
    await deleteStoredFileIfExists(student.aadhaarDoc?.storedPath);
    await deleteStoredFileIfExists(student.idCardDoc?.storedPath);

    student.aadhaarDoc = {
      fileName: file.originalname,
      storedPath: storedName,
      mimeType: cleanMimeType,
      detectedYob: verification.detectedYob || validYob,
      verification: verificationPayload,
      uploadedAt: new Date()
    };
    student.idCardDoc = null;

    const nameDiff = classifyNameChange(student.originalName, trimmedName);
    student.name = trimmedName;
    student.gender = nextGender;
    student.yob = validYob;
    student.status = "confirmed";
    student.attendance = "Present";
    student.absentReason = "";
    student.absentNotes = "";
    student.rejectReason = "";
    student.rejectNotes = "";
    student.isReplaced = true;
    student.replacementReason = trimmedReason;
    student.replacedAt = new Date();
    student.nameChangeSeverity = nameDiff.severity;
    student.nameSimilarity = nameDiff.similarity;
    student.nameChangeResolved = false;
    student.updatedBy = userId;

    await student.save();
  } catch (err) {
    await deleteStoredFileIfExists(storedName);
    throw err;
  }

  const stats = await getSchoolStats(schoolId);
  return {
    student: formatStudentResponse(student),
    stats,
    verification: verificationPayload
  };
}

/**
 * Resolves a stored student document file path for authenticated preview/download.
 */
export async function getStudentDocumentFile({ schoolId, uid, docType }) {
  if (!["aadhaar", "idCard"].includes(docType)) {
    throw ApiError.badRequest("Document type must be 'aadhaar' or 'idCard'");
  }

  const student = await Student.findOne({ uid: String(uid).toUpperCase(), schoolId }).lean();
  if (!student) {
    throw ApiError.notFound("Student not found in your school");
  }

  return readStudentDocumentResult(student, docType);
}

/**
 * Deletes an uploaded Aadhaar or School ID document from a student record and disk.
 */
export async function deleteStudentDocument({ schoolId, userId, uid, docType }) {
  if (!["aadhaar", "idCard"].includes(docType)) {
    throw ApiError.badRequest("Document type must be 'aadhaar' or 'idCard'");
  }

  const student = await Student.findOne({ uid: String(uid).toUpperCase(), schoolId });
  if (!student) {
    throw ApiError.notFound("Student not found in your school");
  }

  if (docType === "aadhaar") {
    await deleteStoredFileIfExists(student.aadhaarDoc?.storedPath);
    student.aadhaarDoc = null;
  } else {
    await deleteStoredFileIfExists(student.idCardDoc?.storedPath);
    student.idCardDoc = null;
  }

  student.updatedBy = userId;
  await student.save();

  return {
    student: formatStudentResponse(student)
  };
}

/**
 * Shared MongoDB filter builder for Admin student directory and CSV export.
 */
export async function buildAdminStudentFilter({
  schoolId = "all",
  status = "all",
  categoryId = "all",
  search = "",
  changedOnly = false,
  replacedOnly = false,
  unchangedOnly = false
} = {}) {
  const filter = {};

  if (schoolId && schoolId !== "all") {
    filter.schoolId = schoolId;
  }

  if (status && status !== "all") {
    if (!STUDENT_STATUSES.includes(status)) {
      throw ApiError.badRequest(`Invalid status filter: ${status}`);
    }
    filter.status = status;
  }

  const fieldChangedExpr = {
    $or: [
      { $ne: ["$name", "$originalName"] },
      { $ne: ["$yob", "$originalYob"] },
      { $ne: ["$studentId", "$originalStudentId"] }
    ]
  };
  const anyChangedOrReplacedExpr = {
    $or: [{ $eq: ["$isReplaced", true] }, fieldChangedExpr]
  };
  const changedOnlyExpr = {
    $and: [{ $ne: ["$isReplaced", true] }, fieldChangedExpr]
  };

  if (replacedOnly) {
    filter.isReplaced = true;
  } else if (changedOnly) {
    filter.$expr = changedOnlyExpr;
  } else if (unchangedOnly) {
    filter.$expr = { $not: anyChangedOrReplacedExpr };
  }

  if (categoryId && categoryId !== "all") {
    applyCategoryFilter(filter, categoryId);
  }

  const trimmedSearch = String(search || "").trim();
  if (trimmedSearch) {
    const regex = new RegExp(escapeRegex(trimmedSearch), "i");
    const matchingSchools = await School.find({
      $or: [{ name: regex }, { code: regex }]
    })
      .select("_id")
      .lean();
    const schoolIds = matchingSchools.map((sc) => sc._id);

    filter.$or = [
      { name: regex },
      { originalName: regex },
      { studentId: regex },
      { uid: regex },
      ...(schoolIds.length ? [{ schoolId: { $in: schoolIds } }] : [])
    ];
  }

  return filter;
}

/**
 * Lists all minor/major student name changes for Admin review.
 */
export async function listNameChangeAlerts() {
  const docs = await Student.find({
    nameChangeSeverity: { $in: ["minor", "major"] }
  })
    .populate("schoolId", "code name area")
    .sort({ nameChangeResolved: 1, nameChangeSeverity: 1, updatedAt: -1 })
    .lean();

  // Ensure major alerts come before minor alerts
  docs.sort((a, b) => {
    if (a.nameChangeSeverity !== b.nameChangeSeverity) {
      return a.nameChangeSeverity === "major" ? -1 : 1;
    }
    return Number(a.nameChangeResolved) - Number(b.nameChangeResolved);
  });

  return docs.map((d) => formatStudentResponse(d, { docUrlBase: "/api/admin/students" }));
}

/**
 * Marks a student's name change as approved/resolved by Admin.
 */
export async function approveNameChange({ uid, userId }) {
  const student = await Student.findOne({ uid: String(uid).toUpperCase() }).populate(
    "schoolId",
    "code name area"
  );
  if (!student) {
    throw ApiError.notFound("Student not found");
  }

  student.nameChangeResolved = true;
  student.updatedBy = userId;
  await student.save();

  return formatStudentResponse(student, { docUrlBase: "/api/admin/students" });
}

/**
 * Reverts a student's name back to originalName and clears the name-change alert.
 */
export async function revertNameChange({ uid, userId }) {
  const student = await Student.findOne({ uid: String(uid).toUpperCase() }).populate(
    "schoolId",
    "code name area"
  );
  if (!student) {
    throw ApiError.notFound("Student not found");
  }

  student.name = student.originalName;
  student.nameChangeSeverity = "none";
  student.nameSimilarity = 100;
  student.nameChangeResolved = true;
  student.updatedBy = userId;
  await student.save();

  return formatStudentResponse(student, { docUrlBase: "/api/admin/students" });
}

/**
 * Lists all rejected players across all schools for Admin review.
 */
export async function listRejectedStudents() {
  const docs = await Student.find({ status: "rejected" })
    .populate("schoolId", "code name area")
    .sort({ updatedAt: -1 })
    .lean();

  return docs.map((d) => formatStudentResponse(d, { docUrlBase: "/api/admin/students" }));
}

/**
 * Restores a rejected player back to pending status.
 */
export async function restoreRejectedStudent({ uid, userId }) {
  const student = await Student.findOne({ uid: String(uid).toUpperCase() }).populate(
    "schoolId",
    "code name area"
  );
  if (!student) {
    throw ApiError.notFound("Student not found");
  }

  student.status = "pending";
  student.rejectReason = "";
  student.rejectNotes = "";
  student.updatedBy = userId;
  await student.save();

  return formatStudentResponse(student, { docUrlBase: "/api/admin/students" });
}

/**
 * Lists all absent / not-coming players across all schools.
 */
export async function listAbsentStudents() {
  const docs = await Student.find({ status: "absent" })
    .populate("schoolId", "code name area")
    .sort({ updatedAt: -1 })
    .lean();

  return docs.map((d) => formatStudentResponse(d, { docUrlBase: "/api/admin/students" }));
}

/**
 * Paginated directory of students across all schools (Admin only).
 */
export async function listAdminDirectory({
  page = 1,
  limit = 25,
  schoolId = "all",
  status = "all",
  categoryId = "all",
  search = "",
  changedOnly = false,
  replacedOnly = false,
  unchangedOnly = false
} = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 25));

  const filter = await buildAdminStudentFilter({
    schoolId,
    status,
    categoryId,
    search,
    changedOnly,
    replacedOnly,
    unchangedOnly
  });
  const total = await Student.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const boundedPage = Math.min(safePage, totalPages);

  const docs = await Student.find(filter)
    .populate("schoolId", "code name area")
    .sort({ uid: 1 })
    .skip((boundedPage - 1) * safeLimit)
    .limit(safeLimit)
    .lean();

  return {
    students: docs.map((d) => formatStudentResponse(d, { docUrlBase: "/api/admin/students" })),
    pagination: {
      page: boundedPage,
      limit: safeLimit,
      total,
      totalPages
    }
  };
}

/**
 * Allows Admin to register a student directly in MongoDB under a chosen school.
 */
export async function adminCreateStudent({ userId, payload = {} }) {
  const { schoolId, name, gender, yob } = payload;
  if (!schoolId) {
    throw ApiError.badRequest("schoolId is required");
  }

  const school = await School.findById(schoolId).lean();
  if (!school) {
    throw ApiError.notFound("Target school not found");
  }

  const trimmedName = String(name || "").trim();
  if (!trimmedName) {
    throw ApiError.badRequest("Student name is required");
  }

  if (!GENDERS.includes(gender)) {
    throw ApiError.badRequest("Gender must be Girl or Boy");
  }

  const validYob = validateYob(yob);
  const age = getAgeFromYob(validYob, EVENT_YEAR);
  const csvCategory = `${gender === "Girl" ? "G" : "B"}${String(age).padStart(2, "0")}`;

  const uidSeq = await IdCounter.getNextSeq("student-uid");
  const uid = `STU-${String(uidSeq).padStart(4, "0")}`;

  const counterKey = getCounterKey(gender, age, EVENT_YEAR);
  const maxExisting = await Student.findOne({
    $or: [{ csvCategory }, { gender, yob: validYob }]
  })
    .sort({ seqNum: -1 })
    .select("seqNum")
    .lean();
  const minRequiredSeq = (maxExisting?.seqNum || 0) + 1;
  let seqNum = await IdCounter.getNextSeq(counterKey);
  if (seqNum < minRequiredSeq) {
    await IdCounter.findByIdAndUpdate(
      counterKey,
      { $set: { seq: minRequiredSeq } },
      { upsert: true }
    );
    seqNum = minRequiredSeq;
  }
  const studentId = generateStudentId(gender, validYob, seqNum, EVENT_YEAR);

  const created = await Student.create({
    uid,
    schoolId: school._id,
    studentId,
    originalStudentId: studentId,
    seqNum,
    name: trimmedName,
    originalName: trimmedName,
    csvCategory,
    gender,
    yob: validYob,
    originalYob: validYob,
    isWalkIn: Boolean(payload.isWalkIn),
    attendance: "Present",
    status: "pending",
    updatedBy: userId
  });

  await created.populate("schoolId", "code name area");
  return formatStudentResponse(created, { docUrlBase: "/api/admin/students" });
}

/**
 * Updates an athlete's details or status directly from the Admin portal.
 * Bib No. (studentId) and originalName/originalYob remain immutable.
 */
export async function adminUpdateStudent({ uid, userId, payload = {} }) {
  const student = await Student.findOne({ uid: String(uid || "").toUpperCase() });
  if (!student) {
    throw ApiError.notFound("Student not found");
  }

  const trimmedName = String(payload.name ?? student.name).trim();
  if (!trimmedName) {
    throw ApiError.badRequest("Student name cannot be empty");
  }

  const gender = payload.gender ?? student.gender;
  if (!GENDERS.includes(gender)) {
    throw ApiError.badRequest("Gender must be Girl or Boy");
  }

  const yob = validateYob(payload.yob ?? student.yob);
  const nextStatus = payload.status ?? student.status;
  if (!STUDENT_STATUSES.includes(nextStatus)) {
    throw ApiError.badRequest(`Invalid status: ${nextStatus}`);
  }

  if (payload.schoolId && String(payload.schoolId) !== String(student.schoolId)) {
    const targetSchool = await School.findById(payload.schoolId).lean();
    if (!targetSchool) {
      throw ApiError.notFound("Target school not found");
    }
    student.schoolId = targetSchool._id;
  }

  const nameEval = classifyNameChange(student.originalName, trimmedName);
  student.name = trimmedName;
  student.gender = gender;
  student.yob = yob;
  student.status = nextStatus;
  student.attendance = nextStatus === "absent" ? "Absent" : "Present";
  student.nameChangeSeverity = nameEval.severity;
  student.nameSimilarity = nameEval.similarity;
  student.nameChangeResolved = nameEval.severity !== "none";

  if (nextStatus === "rejected") {
    const reason = String(payload.rejectReason ?? student.rejectReason ?? "").trim();
    student.rejectReason = reason || "Rejected by Admin";
    student.rejectNotes = String(payload.rejectNotes ?? student.rejectNotes ?? "").trim();
  } else {
    student.rejectReason = "";
    student.rejectNotes = "";
  }

  if (nextStatus !== "absent") {
    student.absentReason = "";
    student.absentNotes = "";
  }

  student.updatedBy = userId;
  await student.save();
  await student.populate("schoolId", "code name area");

  return formatStudentResponse(student, { docUrlBase: "/api/admin/students" });
}

/**
 * Deletes an athlete record and its stored encrypted documents (Admin only).
 */
export async function adminDeleteStudent({ uid }) {
  const student = await Student.findOne({ uid: String(uid || "").toUpperCase() }).lean();
  if (!student) {
    throw ApiError.notFound("Student not found");
  }

  const uploadRoot = path.resolve(env.uploadDir);
  for (const doc of [student.aadhaarDoc, student.idCardDoc]) {
    if (!doc?.storedPath) continue;
    const absPath = path.resolve(env.uploadDir, doc.storedPath);
    if (absPath.startsWith(uploadRoot)) {
      await deleteEncryptedDocument(absPath, doc.storedPath);
    }
  }

  await Student.deleteOne({ _id: student._id });

  return {
    deletedUid: student.uid,
    deletedStudentId: student.studentId
  };
}

/**
 * Resolves any student's uploaded document file path for Admin inspection.
 */
export async function adminGetStudentDocumentFile({ uid, docType }) {
  if (!["aadhaar", "idCard"].includes(docType)) {
    throw ApiError.badRequest("Document type must be 'aadhaar' or 'idCard'");
  }

  const student = await Student.findOne({ uid: String(uid).toUpperCase() }).lean();
  if (!student) {
    throw ApiError.notFound("Student not found");
  }

  return readStudentDocumentResult(student, docType);
}

/**
 * Purges all uploaded Aadhaar/School ID encrypted document files from disk/MongoDB and clears student doc metadata.
 */
export async function purgeAllDocumentFiles() {
  let deletedFiles = 0;

  try {
    const entries = await fs.readdir(env.uploadDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile()) {
        await fs.unlink(path.resolve(env.uploadDir, entry.name)).catch(() => {});
        deletedFiles += 1;
      }
    }
  } catch (err) {
    if (err?.code !== "ENOENT") {
      throw err;
    }
  }

  const deletedBlobs = await purgeAllEncryptedBlobs();

  const result = await Student.updateMany(
    {
      $or: [{ aadhaarDoc: { $ne: null } }, { idCardDoc: { $ne: null } }]
    },
    {
      $set: {
        aadhaarDoc: null,
        idCardDoc: null
      }
    }
  );

  return {
    deletedFiles: Math.max(deletedFiles, deletedBlobs),
    clearedStudents: result.modifiedCount || 0
  };
}
