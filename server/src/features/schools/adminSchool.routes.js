import { Router } from "express";
import { ROLES } from "../../config/eventRules.js";
import { authenticate } from "../../shared/middleware/authenticate.js";
import { authorize } from "../../shared/middleware/authorize.js";
import * as schoolService from "./school.service.js";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get("/", async (req, res, next) => {
  try {
    const { spellingStatus, search } = req.query;
    const schools = await schoolService.listAdminSchools({ spellingStatus, search });
    res.status(200).json({ success: true, data: { schools } });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const data = await schoolService.createSchoolWithOptionalTeacher(req.body);
    res.status(201).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.post("/:id/teacher", async (req, res, next) => {
  try {
    const teacher = await schoolService.createSchoolTeacher({
      schoolId: req.params.id,
      payload: req.body
    });
    res.status(201).json({ success: true, data: { teacher } });
  } catch (error) {
    next(error);
  }
});

router.patch("/:id/apply-spelling", async (req, res, next) => {
  try {
    const data = await schoolService.applySchoolSpelling({
      schoolId: req.params.id,
      userId: req.user.id,
      approvedName: req.body?.name
    });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

export default router;
