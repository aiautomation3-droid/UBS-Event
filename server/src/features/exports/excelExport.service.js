import ExcelJS from "exceljs";
import mongoose from "mongoose";
import { env } from "../../config/env.js";
import { ALL_18_CATEGORIES, EVENT_YEAR } from "../../config/eventRules.js";
import { resolveEffectiveCategoryInfo } from "../../shared/utils/categoryHelper.js";
import { School } from "../schools/school.model.js";
import { Student } from "../students/student.model.js";
import { applyCategoryFilter } from "../students/student.service.js";

function safeExcelText(value) {
  const text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) {
    return `'${text}`;
  }
  return text;
}

function resolveAppBaseUrl(candidateOrigin) {
  for (const raw of [candidateOrigin, env.clientUrl]) {
    if (!raw) continue;
    try {
      const parsed = new URL(String(raw).trim());
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed origin candidates
    }
  }
  return "http://localhost:8081";
}

function buildChangesSummary(s) {
  const changes = [];
  if (s.originalName && s.name !== s.originalName) {
    changes.push(`Name: ${s.originalName} -> ${s.name}`);
  }
  if (s.originalYob && s.yob !== s.originalYob) {
    changes.push(`YOB: ${s.originalYob} -> ${s.yob}`);
  }
  if (s.originalStudentId && s.studentId !== s.originalStudentId) {
    changes.push(`Bib: ${s.originalStudentId} -> ${s.studentId}`);
  }
  if (s.isReplaced) {
    changes.push(
      s.replacementReason ? `Replaced (${s.replacementReason})` : "Replaced"
    );
  }
  return changes.join(" | ");
}

function formatVerificationLabel(status) {
  if (status === "confirmed") return "Confirmed";
  if (status === "rejected") return "Rejected";
  if (status === "absent") return "Not Coming";
  return "Pending";
}

const VALID_FILTERS = new Set(["all", "confirmed", "rejected", "changed", "replaced"]);

function getSheetAndFileMeta(filter, schoolCode = "", categoryCode = "") {
  const safeSchool = schoolCode
    ? `${schoolCode.toLowerCase().replace(/[^a-z0-9_-]/g, "")}_`
    : "";
  const safeCategory = categoryCode
    ? `${categoryCode.toLowerCase().replace(/[^a-z0-9_-]/g, "")}_`
    : "";
  const sheetPrefix = categoryCode ? `${categoryCode.toUpperCase()} ` : "";
  const filePrefix = `athletes_${safeSchool}${safeCategory}`;

  if (filter === "confirmed") {
    return {
      sheetName: `${sheetPrefix}Confirmed Athletes`.slice(0, 31),
      fileName: `${filePrefix}confirmed.xlsx`
    };
  }
  if (filter === "rejected") {
    return {
      sheetName: `${sheetPrefix}Rejected Athletes`.slice(0, 31),
      fileName: `${filePrefix}rejected.xlsx`
    };
  }
  if (filter === "changed") {
    return {
      sheetName: `${sheetPrefix}Changed Athletes`.slice(0, 31),
      fileName: `${filePrefix}changed.xlsx`
    };
  }
  if (filter === "replaced") {
    return {
      sheetName: `${sheetPrefix}Replaced Athletes`.slice(0, 31),
      fileName: `${filePrefix}replaced.xlsx`
    };
  }
  if (filter === "all") {
    return {
      sheetName: `${sheetPrefix}All Athletes`.slice(0, 31),
      fileName: `${filePrefix}all.xlsx`
    };
  }
  return {
    sheetName: `${sheetPrefix}Athletes Report`.slice(0, 31),
    fileName: `${filePrefix}confirmed_rejected.xlsx`
  };
}

function getStatusColors(rowStatus) {
  if (rowStatus === "Rejected") {
    return { font: "FFB91C1C", fill: "FFFEE2E2" };
  }
  if (rowStatus === "Replaced") {
    return { font: "FF6D28D9", fill: "FFF3E8FF" };
  }
  if (rowStatus === "Changed") {
    return { font: "FFB45309", fill: "FFFEF3C7" };
  }
  if (rowStatus === "Confirmed") {
    return { font: "FF047857", fill: "FFDCFCE7" };
  }
  if (rowStatus === "Not Coming") {
    return { font: "FF92400E", fill: "FFFEF9C3" };
  }
  return { font: "FF475569", fill: "FFF1F5F9" };
}

/**
 * Generates an Excel (.xlsx) workbook scoped by KPI card filter ('all', 'confirmed', 'rejected', 'changed')
 * and optional schoolId, with Admin-authenticated document view links.
 */
export async function streamConfirmedAndRejectedExcel(
  res,
  { clientOrigin, filter: rawFilter = "", schoolId = "", categoryId = "" } = {}
) {
  const appBaseUrl = resolveAppBaseUrl(clientOrigin);
  const filterKey = String(rawFilter || "").trim().toLowerCase();
  const normalizedFilter = VALID_FILTERS.has(filterKey) ? filterKey : "default";

  const query = {};
  let schoolCode = "";
  let categoryCode = "";

  if (schoolId && mongoose.Types.ObjectId.isValid(schoolId)) {
    query.schoolId = schoolId;
    const sc = await School.findById(schoolId).select("code").lean();
    schoolCode = sc?.code || "";
  }

  if (categoryId && categoryId !== "all") {
    applyCategoryFilter(query, categoryId);
    const cat = ALL_18_CATEGORIES.find((c) => c.id === categoryId);
    if (cat) {
      categoryCode = `${cat.gender === "Girl" ? "G" : "B"}${String(cat.bracketKey).padStart(2, "0")}`;
    }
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

  if (normalizedFilter === "confirmed") {
    query.status = "confirmed";
    query.$expr = { $not: anyChangedOrReplacedExpr };
  } else if (normalizedFilter === "rejected") {
    query.status = "rejected";
  } else if (normalizedFilter === "changed") {
    query.$expr = changedOnlyExpr;
  } else if (normalizedFilter === "replaced") {
    query.isReplaced = true;
  } else if (normalizedFilter === "default") {
    query.$or = [
      { status: { $in: ["confirmed", "rejected"] } },
      { $expr: anyChangedOrReplacedExpr }
    ];
  }

  const students = await Student.find(query)
    .populate("schoolId", "code name area")
    .lean();

  const decorated = students.map((s) => {
    const changesSummary = buildChangesSummary(s);
    const isReplaced = Boolean(s.isReplaced);
    const isChanged = !isReplaced && changesSummary.length > 0;
    const isRejected = s.status === "rejected";
    const rowStatus = isRejected
      ? "Rejected"
      : isReplaced
        ? "Replaced"
        : isChanged
          ? "Changed"
          : s.status === "confirmed"
            ? "Confirmed"
            : s.status === "absent"
              ? "Not Coming"
              : "Pending";
    const sortRank =
      rowStatus === "Confirmed"
        ? 0
        : rowStatus === "Changed"
          ? 1
          : rowStatus === "Replaced"
            ? 2
            : rowStatus === "Pending"
              ? 3
              : rowStatus === "Not Coming"
                ? 4
                : 5;
    return {
      student: s,
      changesSummary,
      rowStatus,
      sortRank
    };
  });

  decorated.sort((a, b) => {
    if (a.sortRank !== b.sortRank) return a.sortRank - b.sortRank;
    return String(a.student.name || "").localeCompare(String(b.student.name || ""), undefined, {
      sensitivity: "base"
    });
  });

  const { sheetName, fileName } = getSheetAndFileMeta(normalizedFilter, schoolCode, categoryCode);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Athletics Kids Cup Event Portal";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: "frozen", ySplit: 1 }]
  });

  sheet.columns = [
    { header: "Sr. No.", key: "srNo", width: 9 },
    { header: "Status", key: "status", width: 14 },
    { header: "Verification", key: "verification", width: 14 },
    { header: "Bib No", key: "bibNo", width: 13 },
    { header: "Student Name", key: "name", width: 26 },
    { header: "Original Name", key: "originalName", width: 26 },
    { header: "Changes Summary", key: "changesSummary", width: 38 },
    { header: "School Code", key: "schoolCode", width: 14 },
    { header: "School Name", key: "schoolName", width: 32 },
    { header: "Gender", key: "gender", width: 10 },
    { header: "YOB", key: "yob", width: 10 },
    { header: "Category", key: "category", width: 24 },
    { header: "Aadhaar Card", key: "aadhaarLink", width: 18 },
    { header: "School ID Card", key: "idCardLink", width: 18 },
    { header: "Rejection Reason", key: "rejectReason", width: 32 }
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF4F46E5" }
  };
  headerRow.alignment = { vertical: "middle", horizontal: "left" };
  headerRow.height = 24;

  decorated.forEach((entry, index) => {
    const { student: s, changesSummary, rowStatus } = entry;
    const isRejected = rowStatus === "Rejected";
    const cat = resolveEffectiveCategoryInfo(s, EVENT_YEAR);
    const hasAadhaar = Boolean(s.aadhaarDoc?.storedPath);
    const hasIdCard = Boolean(s.idCardDoc?.storedPath);

    const row = sheet.addRow({
      srNo: index + 1,
      status: rowStatus,
      verification: formatVerificationLabel(s.status),
      bibNo: safeExcelText(s.studentId),
      name: safeExcelText(s.name),
      originalName: safeExcelText(s.originalName),
      changesSummary: safeExcelText(changesSummary),
      schoolCode: safeExcelText(s.schoolId?.code || ""),
      schoolName: safeExcelText(s.schoolId?.name || ""),
      gender: safeExcelText(s.gender),
      yob: s.yob,
      category: safeExcelText(cat.categoryLabel),
      aadhaarLink: hasAadhaar ? "View Aadhaar" : "Not Uploaded",
      idCardLink: hasIdCard ? "View ID Card" : "Not Uploaded",
      rejectReason: isRejected ? safeExcelText(s.rejectReason || "") : ""
    });

    const colors = getStatusColors(rowStatus);
    const statusCell = row.getCell("status");
    statusCell.font = { bold: true, color: { argb: colors.font } };
    statusCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: colors.fill }
    };

    const aadhaarCell = row.getCell("aadhaarLink");
    if (hasAadhaar) {
      aadhaarCell.value = {
        text: "View Aadhaar",
        hyperlink: `${appBaseUrl}/admin?uid=${encodeURIComponent(s.uid)}&docType=aadhaar`
      };
      aadhaarCell.font = { color: { argb: "FF2563EB" }, underline: true, bold: true };
    } else {
      aadhaarCell.font = { color: { argb: "FF94A3B8" } };
    }

    const idCardCell = row.getCell("idCardLink");
    if (hasIdCard) {
      idCardCell.value = {
        text: "View ID Card",
        hyperlink: `${appBaseUrl}/admin?uid=${encodeURIComponent(s.uid)}&docType=idCard`
      };
      idCardCell.font = { color: { argb: "FF2563EB" }, underline: true, bold: true };
    } else {
      idCardCell.font = { color: { argb: "FF94A3B8" } };
    }
  });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${fileName}"`
  );
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("X-Content-Type-Options", "nosniff");

  await workbook.xlsx.write(res);
  res.end();
}
