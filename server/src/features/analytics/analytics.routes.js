import { Router } from "express";
import { ROLES } from "../../config/eventRules.js";
import { authenticate } from "../../shared/middleware/authenticate.js";
import { authorize } from "../../shared/middleware/authorize.js";
import * as analyticsController from "./analytics.controller.js";

const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get("/overview", analyticsController.getOverview);
router.get("/categories", analyticsController.getCategories);

export default router;
