import { format as formatCsv } from "fast-csv";
import { EVENT_YEAR } from "../../config/eventRules.js";
import { resolveEffectiveCategoryInfo } from "../../shared/utils/categoryHelper.js";
import { Student } from "../students/student.model.js";
import { buildAdminStudentFilter } from "../students/student.service.js";

/**
 * Streams filtered or full student directory as CSV directly from MongoDB cursor.
 */
export async function streamStudentsCsv(res, queryParams = {}) {
  const filter = await buildAdminStudentFilter(queryParams);

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="event_students.csv"');

  const csvStream = formatCsv({ headers: true });
  csvStream.pipe(res);

  const cursor = Student.find(filter)
    .populate("schoolId", "code name area")
    .sort({ uid: 1 })
    .lean()
    .cursor();

  for await (const s of cursor) {
    const cat = resolveEffectiveCategoryInfo(s, EVENT_YEAR);
    const reason =
      s.status === "rejected" ? s.rejectReason : s.status === "absent" ? s.absentReason : "";

    csvStream.write({
      UID: s.uid,
      BibNo: s.studentId,
      CategoryCSV: s.csvCategory || "",
      OriginalBibNo: s.originalStudentId,
      LastName: s.lastName || "",
      FirstName: s.firstName || "",
      Name: s.name,
      OriginalName: s.originalName,
      SchoolCode: s.schoolId?.code || "",
      SchoolName: s.schoolId?.name || "",
      Gender: s.gender === "Girl" ? "W" : "M",
      YOB: s.yob,
      Age: cat.age,
      Category: cat.categoryLabel,
      Nation: s.nation || "IND",
      EventCode: s.eventCode || "AKC",
      Attendance: s.attendance,
      Status: s.status,
      Reason: reason
    });
  }

  csvStream.end();
}
