import { env } from "./env.js";

export const EVENT_YEAR = env.eventYear;
export const MIN_EVENT_AGE = 7;
export const MAX_EVENT_AGE = 15;
export const MIN_YOB = 2005;
export const MAX_YOB = 2023;

export const ROLES = Object.freeze({
  TEACHER: "teacher",
  ADMIN: "admin"
});

export const GENDERS = Object.freeze(["Girl", "Boy"]);

export const STUDENT_STATUSES = Object.freeze([
  "pending",
  "confirmed",
  "absent",
  "rejected"
]);

export const ATTENDANCE_VALUES = Object.freeze(["Present", "Absent"]);

export const SPELLING_STATUSES = Object.freeze([
  "unverified",
  "verified",
  "flagged"
]);

export const NAME_CHANGE_SEVERITIES = Object.freeze([
  "none",
  "minor",
  "major"
]);

export const ABSENT_REASONS = Object.freeze([
  "Medical / Illness",
  "Family Emergency / Out of Station",
  "School Exam Clash",
  "Parent Did Not Permit",
  "Other"
]);

export const REJECTION_REASONS = Object.freeze([
  "Age Mismatch / Over-age on Aadhaar",
  "Fake or Unclear Aadhaar / ID Document",
  "Student Left School / Not Enrolled",
  "Duplicate Student Entry",
  "Disciplinary / Eligibility Issue",
  "Other"
]);

// 9 age brackets per gender => 18 total categories (Age 7 up to Age 15: G07..G15 & B07..B15)
export const AGE_BRACKETS = Object.freeze([
  { key: "7", label: "Age 7", minAge: 7, maxAge: 7 },
  { key: "8", label: "Age 8", minAge: 8, maxAge: 8 },
  { key: "9", label: "Age 9", minAge: 9, maxAge: 9 },
  { key: "10", label: "Age 10", minAge: 10, maxAge: 10 },
  { key: "11", label: "Age 11", minAge: 11, maxAge: 11 },
  { key: "12", label: "Age 12", minAge: 12, maxAge: 12 },
  { key: "13", label: "Age 13", minAge: 13, maxAge: 13 },
  { key: "14", label: "Age 14", minAge: 14, maxAge: 14 },
  { key: "15", label: "Age 15", minAge: 15, maxAge: 15 }
]);

export const ALL_18_CATEGORIES = Object.freeze(
  GENDERS.flatMap((gender) =>
    AGE_BRACKETS.map((bracket) => ({
      id: `${gender}-${bracket.key}`,
      gender,
      bracketKey: bracket.key,
      label: `${gender === "Girl" ? "Girls" : "Boys"} • ${bracket.label}`,
      minAge: bracket.minAge,
      maxAge: bracket.maxAge
    }))
  )
);
