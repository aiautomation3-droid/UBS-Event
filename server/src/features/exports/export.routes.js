import { Router } from "express";
import { ROLES } from "../../config/eventRules.js";
import { authenticate } from "../../shared/middleware/authenticate.js";
import { authorize } from "../../shared/middleware/authorize.js";
import { streamStudentsCsv } from "./csvExport.service.js";
import { streamConfirmedAndRejectedExcel } from "./excelExport.service.js";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get("/students/export", async (req, res, next) => {
  try {
    await streamStudentsCsv(res, req.query);
  } catch (error) {
    next(error);
  }
});

router.get("/students/export-excel", async (req, res, next) => {
  try {
    const clientOrigin = req.query.clientOrigin || req.get("origin");
    const filter = req.query.filter;
    const schoolId = req.query.schoolId;
    const categoryId = req.query.categoryId;
    await streamConfirmedAndRejectedExcel(res, { clientOrigin, filter, schoolId, categoryId });
  } catch (error) {
    next(error);
  }
});

export default router;
