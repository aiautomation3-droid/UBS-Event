import { ALL_18_CATEGORIES, EVENT_YEAR } from "../../config/eventRules.js";
import { resolveEffectiveCategoryInfo } from "../../shared/utils/categoryHelper.js";
import { School } from "../schools/school.model.js";
import { Student } from "../students/student.model.js";

/**
 * Computes global Admin dashboard KPIs across all schools, students, and alerts.
 */
export async function getAdminOverview() {
  const fieldChangedCondition = {
    $or: [
      { $ne: ["$name", "$originalName"] },
      { $ne: ["$yob", "$originalYob"] },
      { $ne: ["$studentId", "$originalStudentId"] }
    ]
  };
  const anyChangedOrReplacedCondition = {
    $or: [{ $eq: ["$isReplaced", true] }, fieldChangedCondition]
  };
  const changedOnlyCondition = {
    $and: [{ $ne: ["$isReplaced", true] }, fieldChangedCondition]
  };

  const [
    totalSchools,
    flaggedSchools,
    statusAgg,
    confirmedWithoutChangesCount,
    changedCount,
    replacedCount,
    unresolvedMajorNameChanges,
    totalNameEdits
  ] = await Promise.all([
    School.countDocuments(),
    School.countDocuments({ spellingStatus: "flagged" }),
    Student.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Student.countDocuments({
      status: "confirmed",
      $expr: { $not: anyChangedOrReplacedCondition }
    }),
    Student.countDocuments({
      $expr: changedOnlyCondition
    }),
    Student.countDocuments({ isReplaced: true }),
    Student.countDocuments({ nameChangeSeverity: "major", nameChangeResolved: false }),
    Student.countDocuments({ nameChangeSeverity: { $in: ["minor", "major"] } })
  ]);

  const counts = {
    totalStudents: 0,
    confirmed: 0,
    pending: 0,
    absent: 0,
    rejected: 0,
    changed: changedCount || 0,
    replaced: replacedCount || 0
  };

  let rawConfirmedTotal = 0;
  for (const row of statusAgg) {
    if (row._id === "confirmed") {
      rawConfirmedTotal = row.count;
    } else if (row._id in counts) {
      counts[row._id] = row.count;
    }
    counts.totalStudents += row.count;
  }

  counts.confirmed = confirmedWithoutChangesCount || 0;
  const reviewed = rawConfirmedTotal + counts.absent + counts.rejected;
  const readinessPercent =
    counts.totalStudents > 0 ? Math.round((reviewed / counts.totalStudents) * 100) : 0;

  const urgentAlertsCount = unresolvedMajorNameChanges + counts.rejected + flaggedSchools;

  return {
    totalSchools,
    flaggedSchools,
    ...counts,
    reviewed,
    readinessPercent,
    unresolvedMajorNameChanges,
    totalNameEdits,
    urgentAlertsCount
  };
}

/**
 * Aggregates student counts & confirmation progress across all 18 age/gender categories.
 */
export async function getCategoriesOverview() {
  const grouped = await Student.aggregate([
    {
      $group: {
        _id: {
          gender: "$gender",
          yob: "$yob",
          csvCategory: "$csvCategory",
          status: "$status"
        },
        count: { $sum: 1 }
      }
    }
  ]);

  const bucketMap = new Map();
  for (const cat of ALL_18_CATEGORIES) {
    bucketMap.set(cat.id, {
      ...cat,
      total: 0,
      confirmed: 0,
      pending: 0,
      absent: 0,
      rejected: 0,
      confirmedPercent: 0
    });
  }

  for (const row of grouped) {
    const info = resolveEffectiveCategoryInfo(row._id, EVENT_YEAR);
    if (!info.valid) continue;
    const bucket = bucketMap.get(info.categoryId);
    if (!bucket) continue;
    if (row._id.status in bucket) {
      bucket[row._id.status] += row.count;
    }
    bucket.total += row.count;
  }

  const categories = Array.from(bucketMap.values()).map((cat) => ({
    ...cat,
    confirmedPercent: cat.total > 0 ? Math.round((cat.confirmed / cat.total) * 100) : 0
  }));

  return {
    eventYear: EVENT_YEAR,
    categories,
    girls: categories.filter((c) => c.gender === "Girl"),
    boys: categories.filter((c) => c.gender === "Boy")
  };
}
