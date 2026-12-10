import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import authRoutes from "./features/auth/auth.routes.js";
import teacherSchoolRoutes from "./features/schools/teacherSchool.routes.js";
import adminSchoolRoutes from "./features/schools/adminSchool.routes.js";
import teacherStudentRoutes from "./features/students/teacherStudent.routes.js";
import adminStudentRoutes from "./features/students/adminStudent.routes.js";
import analyticsRoutes from "./features/analytics/analytics.routes.js";
import exportRoutes from "./features/exports/export.routes.js";
import { errorHandler, notFoundHandler } from "./shared/middleware/errorHandler.js";
import { trackAdminMutations } from "./shared/utils/adminSyncState.js";

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
  })
);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || !env.isProd || origin === env.clientUrl) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    success: true,
    status: "ok",
    eventYear: env.eventYear
  });
});

// Public / Auth routes
app.use("/api/auth", authRoutes);

// Teacher-only portal routes
app.use("/api/teacher/school", trackAdminMutations, teacherSchoolRoutes);
app.use("/api/teacher/students", trackAdminMutations, teacherStudentRoutes);

// Admin-only portal routes (blocked for teachers with 403)
app.use("/api/admin/schools", trackAdminMutations, adminSchoolRoutes);
app.use("/api/admin", trackAdminMutations, analyticsRoutes);
app.use("/api/admin", trackAdminMutations, exportRoutes);
app.use("/api/admin", trackAdminMutations, adminStudentRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
