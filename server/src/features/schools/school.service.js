import mongoose from "mongoose";
import { ROLES } from "../../config/eventRules.js";
import { ApiError } from "../../shared/utils/apiError.js";
import { User } from "../auth/user.model.js";
import { Student } from "../students/student.model.js";
import { School } from "./school.model.js";

/**
 * Computes verification KPI statistics for a single school.
 */
export async function getSchoolStats(schoolId) {
  const objectId = new mongoose.Types.ObjectId(schoolId);
  const grouped = await Student.aggregate([
    { $match: { schoolId: objectId } },
    { $group: { _id: "$status", count: { $sum: 1 } } }
  ]);

  const counts = {
    total: 0,
    confirmed: 0,
    pending: 0,
    absent: 0,
    rejected: 0
  };

  for (const item of grouped) {
    if (item._id in counts) {
      counts[item._id] = item.count;
    }
    counts.total += item.count;
  }

  const reviewed = counts.confirmed + counts.absent + counts.rejected;
  const readinessPercent = counts.total > 0 ? Math.round((reviewed / counts.total) * 100) : 0;

  return {
    ...counts,
    reviewed,
    readinessPercent
  };
}

/**
 * Resolves which schoolId a teacher request operates on.
 * School-assigned teachers are permanently locked to req.user.schoolId;
 * coordinator teachers (schoolId: null) can select from registered schools.
 */
export async function resolveTeacherSchoolId(user, requestedSchoolId = null) {
  if (user.schoolId) {
    return user.schoolId;
  }

  if (requestedSchoolId) {
    if (!mongoose.Types.ObjectId.isValid(requestedSchoolId)) {
      throw ApiError.badRequest("Invalid schoolId");
    }
    const exists = await School.exists({ _id: requestedSchoolId });
    if (!exists) {
      throw ApiError.notFound("Selected school not found");
    }
    return String(requestedSchoolId);
  }

  const firstSchool = await School.findOne({}).sort({ code: 1 }).select("_id").lean();
  if (!firstSchool) {
    throw ApiError.notFound("No schools found in database");
  }
  return String(firstSchool._id);
}

/**
 * Lists schools visible to the logged-in teacher (either their 1 locked school or all schools for a coordinator).
 */
export async function listTeacherSchools(user, { search = "" } = {}) {
  const filter = {};
  if (user.schoolId) {
    filter._id = user.schoolId;
  }

  const trimmedSearch = String(search || "").trim();
  if (trimmedSearch) {
    const escaped = trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [{ code: regex }, { name: regex }, { area: regex }];
  }

  const [schools, countAgg] = await Promise.all([
    School.find(filter).sort({ code: 1 }).lean(),
    Student.aggregate([{ $group: { _id: "$schoolId", total: { $sum: 1 } } }])
  ]);

  const countMap = new Map(countAgg.map((row) => [String(row._id), row.total]));

  return schools.map((sc) => ({
    ...sc,
    id: String(sc._id),
    studentCount: countMap.get(String(sc._id)) || 0
  }));
}

/**
 * Returns the logged-in teacher's assigned school along with live KPI stats.
 */
export async function getTeacherSchoolSummary(schoolId) {
  const school = await School.findById(schoolId).lean();
  if (!school) {
    throw ApiError.notFound("Assigned school not found");
  }

  const stats = await getSchoolStats(schoolId);
  return { school, stats };
}

/**
 * Marks the teacher's assigned school spelling as verified.
 */
export async function verifySchoolSpelling({ schoolId, userId }) {
  const school = await School.findByIdAndUpdate(
    schoolId,
    {
      spellingStatus: "verified",
      correctedName: "",
      spellingNote: "",
      reviewedBy: userId,
      reviewedAt: new Date()
    },
    { new: true }
  ).lean();

  if (!school) {
    throw ApiError.notFound("Assigned school not found");
  }

  const stats = await getSchoolStats(schoolId);
  return {
    school: {
      ...school,
      id: String(school._id),
      studentCount: stats.total
    },
    stats
  };
}

/**
 * Flags a school spelling correction request and updates the displayed school name (preserving originalName).
 */
export async function flagSchoolSpelling({ schoolId, userId, correctedName, spellingNote }) {
  const trimmedName = String(correctedName || "").trim();
  if (!trimmedName) {
    throw ApiError.badRequest("Corrected school name is required");
  }

  const trimmedNote = String(spellingNote || "").trim() || "Teacher requested spelling update";

  const school = await School.findByIdAndUpdate(
    schoolId,
    {
      name: trimmedName,
      spellingStatus: "flagged",
      correctedName: trimmedName,
      spellingNote: trimmedNote,
      reviewedBy: userId,
      reviewedAt: new Date()
    },
    { new: true }
  ).lean();

  if (!school) {
    throw ApiError.notFound("Assigned school not found");
  }

  const stats = await getSchoolStats(schoolId);
  return {
    school: {
      ...school,
      id: String(school._id),
      studentCount: stats.total
    },
    stats
  };
}

/**
 * Lists all schools with per-school participation stats and assigned teachers (Admin only).
 */
export async function listAdminSchools({ spellingStatus = "all", search = "" } = {}) {
  const filter = {};
  if (spellingStatus && spellingStatus !== "all") {
    filter.spellingStatus = spellingStatus;
  }

  const trimmedSearch = String(search || "").trim();
  if (trimmedSearch) {
    const escaped = trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, "i");
    filter.$or = [{ code: regex }, { name: regex }, { area: regex }];
  }

  const [schools, studentAgg, teachers] = await Promise.all([
    School.find(filter).sort({ code: 1 }).lean(),
    Student.aggregate([
      {
        $group: {
          _id: { schoolId: "$schoolId", status: "$status" },
          count: { $sum: 1 },
          changedCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$isReplaced", true] },
                    {
                      $or: [
                        { $ne: ["$name", "$originalName"] },
                        { $ne: ["$yob", "$originalYob"] },
                        { $ne: ["$studentId", "$originalStudentId"] }
                      ]
                    }
                  ]
                },
                1,
                0
              ]
            }
          },
          replacedCount: {
            $sum: {
              $cond: [{ $eq: ["$isReplaced", true] }, 1, 0]
            }
          }
        }
      }
    ]),
    User.find({ role: ROLES.TEACHER }).select("name email schoolId isActive").lean()
  ]);

  const statsMap = new Map();
  for (const row of studentAgg) {
    const key = String(row._id.schoolId);
    if (!statsMap.has(key)) {
      statsMap.set(key, {
        total: 0,
        confirmed: 0,
        pending: 0,
        absent: 0,
        rejected: 0,
        changed: 0,
        replaced: 0
      });
    }
    const bucket = statsMap.get(key);
    if (row._id.status in bucket) {
      bucket[row._id.status] = row.count;
    }
    bucket.total += row.count;
    bucket.changed += row.changedCount || 0;
    bucket.replaced += row.replacedCount || 0;
  }

  const teachersBySchool = new Map();
  for (const t of teachers) {
    if (!t.schoolId) continue;
    const key = String(t.schoolId);
    if (!teachersBySchool.has(key)) teachersBySchool.set(key, []);
    teachersBySchool.get(key).push({
      id: String(t._id),
      name: t.name,
      email: t.email,
      isActive: t.isActive
    });
  }

  return schools.map((sc) => {
    const key = String(sc._id);
    const stats = statsMap.get(key) || {
      total: 0,
      confirmed: 0,
      pending: 0,
      absent: 0,
      rejected: 0,
      changed: 0,
      replaced: 0
    };
    return {
      ...sc,
      id: key,
      stats,
      teachers: teachersBySchool.get(key) || []
    };
  });
}

/**
 * Creates a real school (and optionally its linked teacher account) in MongoDB.
 */
export async function createSchoolWithOptionalTeacher(payload = {}) {
  const code = String(payload.code || "").trim().toUpperCase();
  const name = String(payload.name || "").trim();
  const area = String(payload.area || "").trim();

  if (!code || !name || !area) {
    throw ApiError.badRequest("School code, name, and area are required");
  }

  const hasTeacherInput = Boolean(payload.teacherEmail || payload.teacherPassword || payload.teacherName);
  let normalizedTeacherEmail = null;

  if (hasTeacherInput) {
    normalizedTeacherEmail = String(payload.teacherEmail || "").toLowerCase().trim();
    if (!normalizedTeacherEmail || !payload.teacherPassword) {
      throw ApiError.badRequest("Teacher email and password are required when creating a teacher");
    }
    const existingTeacher = await User.findOne({ email: normalizedTeacherEmail }).lean();
    if (existingTeacher) {
      throw ApiError.conflict(`User already exists with email: ${normalizedTeacherEmail}`);
    }
  }

  const school = await School.create({
    code,
    name,
    originalName: name,
    area
  });

  let teacher = null;
  if (hasTeacherInput) {
    teacher = await User.create({
      name: String(payload.teacherName || `${name} Coordinator`).trim(),
      email: normalizedTeacherEmail,
      passwordHash: String(payload.teacherPassword),
      role: ROLES.TEACHER,
      schoolId: school._id
    });
  }

  return {
    school: { ...school.toJSON(), id: String(school._id) },
    teacher: teacher ? teacher.toJSON() : null
  };
}

/**
 * Creates a teacher account bound exclusively to a given school.
 */
export async function createSchoolTeacher({ schoolId, payload = {} }) {
  const school = await School.findById(schoolId).lean();
  if (!school) {
    throw ApiError.notFound("School not found");
  }

  const email = String(payload.email || "").toLowerCase().trim();
  const password = String(payload.password || "");
  const name = String(payload.name || `${school.name} Coordinator`).trim();

  if (!email || !password) {
    throw ApiError.badRequest("Teacher email and password are required");
  }

  const teacher = await User.create({
    name,
    email,
    passwordHash: password,
    role: ROLES.TEACHER,
    schoolId: school._id
  });

  return teacher.toJSON();
}

/**
 * Applies a requested or admin-entered school spelling update and marks verified.
 */
export async function applySchoolSpelling({ schoolId, userId, approvedName }) {
  const school = await School.findById(schoolId);
  if (!school) {
    throw ApiError.notFound("School not found");
  }

  const nextName = String(approvedName || school.correctedName || school.name).trim();
  if (!nextName) {
    throw ApiError.badRequest("School name cannot be empty");
  }

  school.name = nextName;
  school.spellingStatus = "verified";
  school.correctedName = "";
  school.spellingNote = "";
  school.reviewedBy = userId;
  school.reviewedAt = new Date();
  await school.save();

  const stats = await getSchoolStats(school._id);
  return {
    school: { ...school.toJSON(), id: String(school._id) },
    stats
  };
}
