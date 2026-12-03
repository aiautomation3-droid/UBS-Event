import ExcelJS from "exceljs";
import { EVENT_YEAR } from "../../config/eventRules.js";
import { getCategoryInfo } from "../../shared/utils/categoryHelper.js";
import { Student } from "../students/student.model.js";

/**
 * Generates an Excel (.xlsx) workbook containing Confirmed and Rejected students in one sheet.
 */
export async function streamConfirmedAndRejectedExcel(res) {
  const students = await Student.find({ status: { $in: ["confirmed", "rejected"] } })
    .populate("schoolId", "code name area")
    .sort({ status: 1, uid: 1 })
    .lean();

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Athletics Kids Cup Event Portal";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Confirmed & Rejected", {
    views: [{ state: "frozen", ySplit: 1 }]
  });

  sheet.columns = [
    { header: "Sr. No.", key: "srNo", width: 9 },
    { header: "Status", key: "status", width: 14 },
    { header: "Bib No", key: "bibNo", width: 13 },
    { header: "Student Name", key: "name", width: 26 },
    { header: "Original Name", key: "originalName", width: 26 },
    { header: "School Code", key: "schoolCode", width: 14 },
    { header: "School Name", key: "schoolName", width: 34 },
    { header: "Gender", key: "gender", width: 10 },
    { header: "YOB", key: "yob", width: 10 },
    { header: "Category", key: "category", width: 24 },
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

  students.forEach((s, index) => {
    const isRejected = s.status === "rejected";
    const cat = getCategoryInfo(s.gender, s.yob, EVENT_YEAR);

    const row = sheet.addRow({
      srNo: index + 1,
      status: isRejected ? "Rejected" : "Confirmed",
      bibNo: s.studentId,
      name: s.name,
      originalName: s.originalName,
      schoolCode: s.schoolId?.code || "",
      schoolName: s.schoolId?.name || "",
      gender: s.gender,
      yob: s.yob,
      category: cat.categoryLabel,
      rejectReason: isRejected ? s.rejectReason || "" : ""
    });

    const statusCell = row.getCell("status");
    statusCell.font = {
      bold: true,
      color: { argb: isRejected ? "FFB91C1C" : "FF047857" }
    };
    statusCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: isRejected ? "FFFEE2E2" : "FFDCFCE7" }
    };
  });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    'attachment; filename="athletes_confirmed_rejected.xlsx"'
  );

  await workbook.xlsx.write(res);
  res.end();
}
