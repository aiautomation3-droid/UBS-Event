import { Router } from "express";
import { ROLES } from "../../config/eventRules.js";
import { authenticate } from "../../shared/middleware/authenticate.js";
import { authorize } from "../../shared/middleware/authorize.js";
import { documentUpload } from "../../shared/middleware/upload.js";
import { ApiError } from "../../shared/utils/apiError.js";
import { resolveTeacherSchoolId } from "../schools/school.service.js";
import * as studentService from "./student.service.js";

const router = Router();

router.use(authenticate, authorize(ROLES.TEACHER));

router.get("/", async (req, res, next) => {
  try {
    const { status, categoryId, search, schoolId: querySchoolId } = req.query;
    const schoolId = await resolveTeacherSchoolId(req.user, querySchoolId);
    const data = await studentService.listTeacherStudents(schoolId, {
      status,
      categoryId,
      search
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.post("/", (_req, _res, next) => {
  next(
    ApiError.forbidden(
      "Adding new athletes is closed. Please verify existing athletes from your school's final list."
    )
  );
});

router.put("/:uid", async (req, res, next) => {
  try {
    const schoolId = await resolveTeacherSchoolId(
      req.user,
      req.body?.schoolId || req.query.schoolId
    );
    const data = await studentService.updateTeacherStudent({
      schoolId,
      userId: req.user.id,
      uid: req.params.uid,
      payload: req.body
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.post("/:uid/replace", documentUpload.single("file"), async (req, res, next) => {
  try {
    const schoolId = await resolveTeacherSchoolId(
      req.user,
      req.body?.schoolId || req.query.schoolId
    );
    const data = await studentService.replaceTeacherStudent({
      schoolId,
      userId: req.user.id,
      uid: req.params.uid,
      reason: req.body?.reason,
      name: req.body?.name,
      gender: req.body?.gender,
      yob: req.body?.yob,
      file: req.file
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.post("/:uid/documents", documentUpload.single("file"), async (req, res, next) => {
  try {
    const schoolId = await resolveTeacherSchoolId(
      req.user,
      req.body?.schoolId || req.query.schoolId
    );
    const docType = req.body?.docType || req.query?.docType;
    const detectedYobInput = req.body?.detectedYob;
    const candidateName = req.body?.candidateName;
    const data = await studentService.uploadStudentDocument({
      schoolId,
      userId: req.user.id,
      uid: req.params.uid,
      docType,
      file: req.file,
      detectedYobInput,
      candidateName
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.get("/:uid/documents/:docType", async (req, res, next) => {
  try {
    const schoolId = await resolveTeacherSchoolId(req.user, req.query.schoolId);
    const fileInfo = await studentService.getStudentDocumentFile({
      schoolId,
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

router.delete("/:uid/documents/:docType", async (req, res, next) => {
  try {
    const schoolId = await resolveTeacherSchoolId(req.user, req.query.schoolId);
    const data = await studentService.deleteStudentDocument({
      schoolId,
      userId: req.user.id,
      uid: req.params.uid,
      docType: req.params.docType
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

export default router;
