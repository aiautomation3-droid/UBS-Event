import { Router } from "express";
import { ROLES } from "../../config/eventRules.js";
import { authenticate } from "../../shared/middleware/authenticate.js";
import { authorize } from "../../shared/middleware/authorize.js";
import { excelUpload } from "../../shared/middleware/upload.js";
import { ApiError } from "../../shared/utils/apiError.js";
import * as bulkImportService from "./bulkImport.service.js";
import * as studentService from "./student.service.js";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

// Name-change alerts
router.get("/alerts/name-changes", async (_req, res, next) => {
  try {
    const alerts = await studentService.listNameChangeAlerts();
    res.status(200).json({ success: true, data: { alerts } });
  } catch (error) {
    next(error);
  }
});

router.patch("/alerts/name-changes/:uid/approve", async (req, res, next) => {
  try {
    const student = await studentService.approveNameChange({
      uid: req.params.uid,
      userId: req.user.id
    });
    res.status(200).json({ success: true, data: { student } });
  } catch (error) {
    next(error);
  }
});

router.patch("/alerts/name-changes/:uid/revert", async (req, res, next) => {
  try {
    const student = await studentService.revertNameChange({
      uid: req.params.uid,
      userId: req.user.id
    });
    res.status(200).json({ success: true, data: { student } });
  } catch (error) {
    next(error);
  }
});

// Rejected & Absent lists
router.get("/students/rejected", async (_req, res, next) => {
  try {
    const students = await studentService.listRejectedStudents();
    res.status(200).json({ success: true, data: { students } });
  } catch (error) {
    next(error);
  }
});

router.patch("/students/:uid/restore", async (req, res, next) => {
  try {
    const student = await studentService.restoreRejectedStudent({
      uid: req.params.uid,
      userId: req.user.id
    });
    res.status(200).json({ success: true, data: { student } });
  } catch (error) {
    next(error);
  }
});

router.get("/students/absent", async (_req, res, next) => {
  try {
    const students = await studentService.listAbsentStudents();
    res.status(200).json({ success: true, data: { students } });
  } catch (error) {
    next(error);
  }
});

// Directory & creation
router.get("/students", async (req, res, next) => {
  try {
    const {
      page,
      limit,
      schoolId,
      status,
      categoryId,
      search,
      changedOnly,
      replacedOnly,
      unchangedOnly
    } = req.query;
    const data = await studentService.listAdminDirectory({
      page,
      limit,
      schoolId,
      status,
      categoryId,
      search,
      changedOnly: changedOnly === "true" || changedOnly === true,
      replacedOnly: replacedOnly === "true" || replacedOnly === true,
      unchangedOnly: unchangedOnly === "true" || unchangedOnly === true
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.get("/students/bulk-template", async (_req, res, next) => {
  try {
    const buffer = await bulkImportService.generateBulkTemplateWorkbook();
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="bulk_students_template.xlsx"'
    );
    res.status(200).send(Buffer.from(buffer));
  } catch (error) {
    next(error);
  }
});

router.post("/students/bulk-import", excelUpload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      throw ApiError.badRequest("Please select an Excel (.xlsx) or CSV file to upload.");
    }
    const result = await bulkImportService.bulkImportStudentsFromBuffer({
      buffer: req.file.buffer,
      originalName: req.file.originalname,
      userId: req.user.id,
      fallbackSchoolId: req.body?.schoolId || null
    });
    res.status(201).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

router.post("/students", async (req, res, next) => {
  try {
    const student = await studentService.adminCreateStudent({
      userId: req.user.id,
      payload: req.body
    });
    res.status(201).json({ success: true, data: { student } });
  } catch (error) {
    next(error);
  }
});

router.put("/students/:uid", async (req, res, next) => {
  try {
    const student = await studentService.adminUpdateStudent({
      uid: req.params.uid,
      userId: req.user.id,
      payload: req.body
    });
    res.status(200).json({ success: true, data: { student } });
  } catch (error) {
    next(error);
  }
});

router.delete("/students/:uid", async (req, res, next) => {
  try {
    const result = await studentService.adminDeleteStudent({
      uid: req.params.uid
    });
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
});

router.get("/students/:uid/documents/:docType", async (req, res, next) => {
  try {
    const fileInfo = await studentService.adminGetStudentDocumentFile({
      uid: req.params.uid,
      docType: req.params.docType
    });
    res.setHeader("Content-Type", fileInfo.mimeType);
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(fileInfo.fileName)}"`);
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.send(fileInfo.buffer);
  } catch (error) {
    next(error);
  }
});

router.delete("/documents/purge", async (_req, res, next) => {
  try {
    const result = await studentService.purgeAllDocumentFiles();
    res.json({
      success: true,
      message: `Purged ${result.deletedFiles} encrypted document file(s) across ${result.clearedStudents} student record(s).`,
      ...result
    });
  } catch (error) {
    next(error);
  }
});

export default router;
