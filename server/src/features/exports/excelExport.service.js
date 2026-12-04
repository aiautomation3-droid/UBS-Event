import ExcelJS from "exceljs";
import { env } from "../../config/env.js";
import { EVENT_YEAR } from "../../config/eventRules.js";
import { getCategoryInfo } from "../../shared/utils/categoryHelper.js";
import "../schools/school.model.js";
import { Student } from "../students/student.model.js";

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
  return changes.join(" | ");
}

function formatVerificationLabel(status) {
  if (status === "confirmed") return "Confirmed";
  if (status === "rejected") return "Rejected";
  if (status === "absent") return "Not Coming";
  return "Pending";
}

/**
 * Generates an Excel (.xlsx) workbook with Confirmed, Changed, and Rejected students
 * plus Admin-authenticated links to view Aadhaar & School ID documents safely.
 */
export async function streamConfirmedAndRejectedExcel(res, { clientOrigin } = {}) {
  const appBaseUrl = resolveAppBaseUrl(clientOrigin);

  const students = await Student.find({
    $or: [
      { status: { $in: ["confirmed", "rejected"] } },
      {
        $expr: {
          $or: [
            { $ne: ["$name", "$originalName"] },
            { $ne: ["$yob", "$originalYob"] },
            { $ne: ["$studentId", "$originalStudentId"] }
          ]
        }
      }
    ]
  })
    .populate("schoolId", "code name area")
    .lean();

  const decorated = students.map((s) => {
    const changesSummary = buildChangesSummary(s);
    const isChanged = changesSummary.length > 0;
    const isRejected = s.status === "rejected";
    const rowStatus = isRejected ? "Rejected" : isChanged ? "Changed" : "Confirmed";
    const sortRank = rowStatus === "Confirmed" ? 0 : rowStatus === "Changed" ? 1 : 2;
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

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Athletics Kids Cup Event Portal";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Athletes Report", {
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
    const isChanged = rowStatus === "Changed";
    const cat = getCategoryInfo(s.gender, s.yob, EVENT_YEAR);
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

    const statusCell = row.getCell("status");
    statusCell.font = {
      bold: true,
      color: {
        argb: isRejected ? "FFB91C1C" : isChanged ? "FFB45309" : "FF047857"
      }
    };
    statusCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: {
        argb: isRejected ? "FFFEE2E2" : isChanged ? "FFFEF3C7" : "FFDCFCE7"
      }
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
    'attachment; filename="athletes_confirmed_rejected.xlsx"'
  );
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("X-Content-Type-Options", "nosniff");

  await workbook.xlsx.write(res);
  res.end();
}
