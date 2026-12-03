/**
 * Computes Levenshtein edit distance between two normalized strings.
 */
export function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }

  return dp[m][n];
}

/**
 * Classifies whether a student name edit is unchanged, a minor typo fix, or a major full-name replacement.
 */
export function classifyNameChange(origName, newName) {
  const a = String(origName || "").trim().toLowerCase().replace(/\s+/g, " ");
  const b = String(newName || "").trim().toLowerCase().replace(/\s+/g, " ");

  if (!b || a === b) {
    return { severity: "none", similarity: 100, distance: 0 };
  }

  const maxLen = Math.max(a.length, b.length);
  const distance = levenshtein(a, b);
  const similarity = maxLen === 0 ? 100 : Math.round(((maxLen - distance) / maxLen) * 100);

  const aWords = a.split(" ").filter(Boolean);
  const bWords = b.split(" ").filter(Boolean);
  const sharedWords = aWords.filter((word) => bWords.includes(word)).length;

  if (distance <= 3 || (similarity >= 76 && sharedWords >= 1)) {
    return { severity: "minor", similarity, distance };
  }

  return { severity: "major", similarity, distance };
}
