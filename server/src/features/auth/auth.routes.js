import { Router } from "express";
import { authenticate } from "../../shared/middleware/authenticate.js";
import * as authController from "./auth.controller.js";

const router = Router();

router.get("/schools", authController.listLoginSchools);
router.post("/login", authController.login);
router.post("/refresh", authController.refresh);
router.post("/logout", authController.logout);
router.get("/me", authenticate, authController.me);

export default router;
