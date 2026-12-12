export const EVENT_YEAR = 2026;
export const MIN_EVENT_AGE = 7;
export const MAX_EVENT_AGE = 15;

export const ABSENT_REASONS = [
  "Medical / Illness",
  "Family Emergency / Out of Station",
  "School Exam Clash",
  "Parent Did Not Permit",
  "Other"
];

export const REJECTION_REASONS = [
  "Age Mismatch / Over-age on Aadhaar",
  "Fake or Unclear Aadhaar / ID Document",
  "Student Left School / Not Enrolled",
  "Duplicate Student Entry",
  "Disciplinary / Eligibility Issue",
  "Other"
];

export const AGE_BRACKETS = [
  { key: "7", label: "Age 7", minAge: 7, maxAge: 7 },
  { key: "8", label: "Age 8", minAge: 8, maxAge: 8 },
  { key: "9", label: "Age 9", minAge: 9, maxAge: 9 },
  { key: "10", label: "Age 10", minAge: 10, maxAge: 10 },
  { key: "11", label: "Age 11", minAge: 11, maxAge: 11 },
  { key: "12", label: "Age 12", minAge: 12, maxAge: 12 },
  { key: "13", label: "Age 13", minAge: 13, maxAge: 13 },
  { key: "14", label: "Age 14", minAge: 14, maxAge: 14 },
  { key: "15", label: "Age 15", minAge: 15, maxAge: 15 }
];

export const ALL_18_CATEGORIES = ["Girl", "Boy"].flatMap((gender) =>
  AGE_BRACKETS.map((bracket) => ({
    id: `${gender}-${bracket.key}`,
    code: `${gender === "Girl" ? "G" : "B"}${String(bracket.key).padStart(2, "0")}`,
    gender,
    bracketKey: bracket.key,
    label: `${gender === "Girl" ? "Girls" : "Boys"} • ${bracket.label}`,
    minAge: bracket.minAge,
    maxAge: bracket.maxAge
  }))
);

export function getAgeFromYob(yob, eventYear = EVENT_YEAR) {
  return eventYear - Number(yob);
}

export function getCategoryInfo(gender, yob, eventYear = EVENT_YEAR) {
  const age = getAgeFromYob(yob, eventYear);
  const bracket = AGE_BRACKETS.find((b) => age >= b.minAge && age <= b.maxAge);
  const genderLabel = gender === "Girl" ? "Girls" : "Boys";

  if (!bracket || Number.isNaN(age)) {
    return {
      valid: false,
      age,
      categoryId: `${gender}-OUT`,
      categoryLabel: `${genderLabel} • Age ${Number.isNaN(age) ? "?" : age} (Out of Range)`
    };
  }

  return {
    valid: true,
    age,
    categoryId: `${gender}-${bracket.key}`,
    categoryLabel: `${genderLabel} • ${bracket.label}`
  };
}

export function parseCsvCategory(csvCategory) {
  const match = String(csvCategory || "")
    .trim()
    .toUpperCase()
    .match(/^([GB])(\d{2})$/);
  if (!match) return null;
  const gender = match[1] === "G" ? "Girl" : "Boy";
  const age = Number.parseInt(match[2], 10);
  const bracket = AGE_BRACKETS.find((b) => age >= b.minAge && age <= b.maxAge);
  if (!bracket) return null;
  const genderLabel = gender === "Girl" ? "Girls" : "Boys";
  return {
    valid: true,
    age,
    categoryId: `${gender}-${bracket.key}`,
    categoryLabel: `${genderLabel} • ${bracket.label}`
  };
}

export function getEffectiveCategoryInfo(student, eventYear = EVENT_YEAR) {
  const byYob = getCategoryInfo(student?.gender, student?.yob, eventYear);
  if (byYob.valid) return byYob;
  return parseCsvCategory(student?.csvCategory) || byYob;
}

export function generateStudentId(gender, yob, seqNum = 1, eventYear = EVENT_YEAR) {
  const prefix = gender === "Girl" ? "G" : "B";
  const age = Math.max(1, getAgeFromYob(yob, eventYear));
  const paddedAge = String(age).padStart(2, "0");
  const num = String(seqNum).padStart(2, "0");
  return `${prefix}${paddedAge}${num}`;
}
