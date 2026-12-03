import { AGE_BRACKETS, EVENT_YEAR, GENDERS } from "../../config/eventRules.js";

/**
 * Calculates event-year age from Year of Birth.
 */
export function getAgeFromYob(yob, eventYear = EVENT_YEAR) {
  return eventYear - Number(yob);
}

/**
 * Maps gender + YOB to one of the 18 event categories (Age 6–15).
 */
export function getCategoryInfo(gender, yob, eventYear = EVENT_YEAR) {
  if (!GENDERS.includes(gender)) {
    return {
      valid: false,
      age: NaN,
      bracketKey: null,
      categoryId: "INVALID",
      categoryLabel: "Invalid Gender"
    };
  }

  const age = getAgeFromYob(yob, eventYear);
  const bracket = AGE_BRACKETS.find((b) => age >= b.minAge && age <= b.maxAge);
  const genderPlural = gender === "Girl" ? "Girls" : "Boys";

  if (!bracket || Number.isNaN(age)) {
    return {
      valid: false,
      age,
      bracketKey: null,
      categoryId: `${gender}-OUT`,
      categoryLabel: `${genderPlural} • Age ${Number.isNaN(age) ? "?" : age} (Out of Range)`
    };
  }

  return {
    valid: true,
    age,
    bracketKey: bracket.key,
    categoryId: `${gender}-${bracket.key}`,
    categoryLabel: `${genderPlural} • ${bracket.label} (${age} yrs)`
  };
}

/**
 * Generates an Event Student ID / Bib No like B0701 or G1501.
 */
export function generateStudentId(gender, yob, seqNum, eventYear = EVENT_YEAR) {
  const prefix = gender === "Girl" ? "G" : "B";
  const age = Math.max(1, getAgeFromYob(yob, eventYear));
  const paddedAge = String(age).padStart(2, "0");
  const paddedSeq = String(seqNum).padStart(2, "0");
  return `${prefix}${paddedAge}${paddedSeq}`;
}

/**
 * Builds the atomic IdCounter document key for a (eventYear, gender, age) bucket.
 */
export function getCounterKey(gender, age, eventYear = EVENT_YEAR) {
  return `${eventYear}-${gender}-${age}`;
}
