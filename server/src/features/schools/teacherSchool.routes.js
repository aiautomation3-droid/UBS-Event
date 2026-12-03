import { Router } from "express";
import { ROLES } from "../../config/eventRules.js";
import { authenticate } from "../../shared/middleware/authenticate.js";
import { authorize } from "../../shared/middleware/authorize.js";
import * as schoolService from "./school.service.js";

const router = Router();

router.use(authenticate, authorize(ROLES.TEACHER));

router.get("/list", async (req, res, next) => {
  try {
    const schools = await schoolService.listTeacherSchools(req.user, {
      search: req.query.search
    });
    res.status(200).json({ success: true, data: { schools } });
  } catch (error) {
    next(error);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const schoolId = await schoolService.resolveTeacherSchoolId(req.user, req.query.schoolId);
    const data = await schoolService.getTeacherSchoolSummary(schoolId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.patch("/verify-spelling", async (req, res, next) => {
  try {
    const schoolId = await schoolService.resolveTeacherSchoolId(
      req.user,
      req.body?.schoolId || req.query.schoolId
    );
    const data = await schoolService.verifySchoolSpelling({
      schoolId,
      userId: req.user.id
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.patch("/flag-spelling", async (req, res, next) => {
  try {
    const { correctedName, spellingNote, schoolId: bodySchoolId } = req.body || {};
    const schoolId = await schoolService.resolveTeacherSchoolId(
      req.user,
      bodySchoolId || req.query.schoolId
    );
    const data = await schoolService.flagSchoolSpelling({
      schoolId,
      userId: req.user.id,
      correctedName,
      spellingNote
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

export default router;
