import path from "node:path";
import { PDFParse } from "pdf-parse";
import sharp from "sharp";
import { createWorker } from "tesseract.js";
import { env } from "../../config/env.js";
import { levenshtein } from "./levenshtein.js";

const TESSDATA_DIR = path.join(env.serverRoot, "tessdata");
let ocrChain = Promise.resolve();
let sharedWorkerPromise = null;

async function getOcrWorker() {
  if (!sharedWorkerPromise) {
    sharedWorkerPromise = createWorker("eng", 1, {
      cachePath: TESSDATA_DIR
    }).catch((err) => {
      sharedWorkerPromise = null;
      throw err;
    });
  }
  return sharedWorkerPromise;
}

function enqueueOcr(taskFn) {
  const next = ocrChain.then(taskFn, taskFn);
  ocrChain = next.catch(() => {});
  return next;
}

function redactSensitiveNumbers(text) {
  return String(text || "").replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "XXXX XXXX XXXX");
}

function normalizeWords(value) {
  const stopWords = new Set(["mr", "mrs", "ms", "miss", "kumari", "shri", "smt", "dr"]);
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter((w) => w.length >= 2 && !stopWords.has(w));
}

function computeTokenSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 100;
  const maxLen = Math.max(a.length, b.length);
  const dist = levenshtein(a, b);
  return Math.round(((maxLen - dist) / maxLen) * 100);
}

function computePhraseSimilarity(a, b) {
  const cleanA = normalizeWords(a).join(" ");
  const cleanB = normalizeWords(b).join(" ");
  if (!cleanA || !cleanB) return 0;
  const maxLen = Math.max(cleanA.length, cleanB.length);
  const dist = levenshtein(cleanA, cleanB);
  return Math.round(((maxLen - dist) / maxLen) * 100);
}

/**
 * Checks if OCR tokens/lines match the student's registered or edited name.
 */
export function matchNameAgainstOcrText(rawText, candidateNames = []) {
  const safeText = redactSensitiveNumbers(rawText);
  const allOcrWords = normalizeWords(safeText);
  const ocrLines = safeText
    .split(/\r?\n/)
    .map((line) => normalizeWords(line).join(" "))
    .filter((line) => line.length >= 3);

  let bestResult = {
    matched: false,
    similarity: 0,
    matchedTokens: 0,
    requiredTokens: 0,
    bestMatchedLine: ""
  };

  for (const candidate of candidateNames) {
    const targetTokens = normalizeWords(candidate);
    if (!targetTokens.length) continue;

    let matchedTokens = 0;
    let tokenScoreSum = 0;

    for (const targetWord of targetTokens) {
      let bestWordScore = 0;
      for (const ocrWord of allOcrWords) {
        const sim = computeTokenSimilarity(targetWord, ocrWord);
        if (sim > bestWordScore) bestWordScore = sim;
      }
      if (bestWordScore >= 72) {
        matchedTokens += 1;
      }
      tokenScoreSum += bestWordScore;
    }

    const avgTokenScore = Math.round(tokenScoreSum / targetTokens.length);
    let bestPhraseScore = 0;
    let bestMatchedLine = "";

    for (const line of ocrLines) {
      const sim = computePhraseSimilarity(candidate, line);
      if (sim > bestPhraseScore) {
        bestPhraseScore = sim;
        bestMatchedLine = line;
      }
    }

    // Also check sliding word windows across OCR text in case name wraps across lines
    const windowSize = targetTokens.length;
    for (let i = 0; i <= allOcrWords.length - windowSize; i += 1) {
      const windowPhrase = allOcrWords.slice(i, i + windowSize).join(" ");
      const sim = computePhraseSimilarity(candidate, windowPhrase);
      if (sim > bestPhraseScore) {
        bestPhraseScore = sim;
        bestMatchedLine = windowPhrase;
      }
    }

    const requiredTokens = targetTokens.length >= 2 ? 2 : 1;
    const isMatched = matchedTokens >= requiredTokens || bestPhraseScore >= 72;
    const score = Math.max(bestPhraseScore, avgTokenScore);

    if (
      (isMatched && !bestResult.matched) ||
      (isMatched === bestResult.matched && score > bestResult.similarity)
    ) {
      bestResult = {
        matched: isMatched,
        similarity: score,
        matchedTokens,
        requiredTokens,
        bestMatchedLine
      };
    }
  }

  return bestResult;
}

/**
 * Extracts readable text from an image buffer (local Tesseract) or PDF buffer.
 */
export async function extractDocumentText(buffer, realType) {
  if (realType.kind === "pdf") {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return redactSensitiveNumbers(result?.text || "");
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  const ocrImage = await sharp(buffer)
    .rotate()
    .resize({ width: 1600, withoutEnlargement: false })
    .grayscale()
    .normalize()
    .png()
    .toBuffer();

  return enqueueOcr(async () => {
    const worker = await getOcrWorker();
    const res = await worker.recognize(ocrImage);
    return redactSensitiveNumbers(res?.data?.text || "");
  });
}

/**
 * Parses a birth year (2005–2022) from OCR text if present near DOB/Year labels or standalone.
 */
export function extractBirthYearFromText(text) {
  const safe = String(text || "");
  const dobMatch = safe.match(/(?:DOB|D\.O\.B|Birth|YOB|Year)[^\d]{0,16}(?:[0-3]?\d[\/\-.][01]?\d[\/\-.])?(200[5-9]|201[0-9]|202[0-2])/i);
  if (dobMatch) {
    return Number(dobMatch[1]);
  }
  const slashMatch = safe.match(/\b[0-3]?\d[\/\-.][01]?\d[\/\-.](200[5-9]|201[0-9]|202[0-2])\b/);
  if (slashMatch) {
    return Number(slashMatch[1]);
  }
  return null;
}

/**
 * Verifies an uploaded Aadhaar Card or School ID Card against the student's registered details.
 */
export async function verifyDocumentAgainstStudent({ buffer, realType, docType, student }) {
  const docLabel = docType === "aadhaar" ? "Aadhaar Card" : "School ID Card";
  let extractedText = "";

  try {
    extractedText = await extractDocumentText(buffer, realType);
  } catch (err) {
    console.warn("Document OCR warning:", err?.message || err);
    return {
      status: "unreadable",
      extractedName: "",
      detectedYob: null,
      nameSimilarity: 0,
      mismatchReason: `Could not read the uploaded ${docLabel}. Please upload a clearer photo.`,
      checkedAt: new Date()
    };
  }

  const alphaOnly = extractedText.replace(/[^a-zA-Z0-9]/g, "");
  if (alphaOnly.length < 6) {
    return {
      status: "unreadable",
      extractedName: "",
      detectedYob: null,
      nameSimilarity: 0,
      mismatchReason:
        realType.kind === "pdf"
          ? `Could not read text from this ${docLabel} PDF. Please upload a clear JPG or PNG photo.`
          : `Uploaded ${docLabel} image is too blurry or blank to read. Please capture a clearer photo.`,
      checkedAt: new Date()
    };
  }

  const detectedYob = extractBirthYearFromText(extractedText);
  const nameMatch = matchNameAgainstOcrText(extractedText, [
    student.originalName,
    student.name
  ]);

  if (!nameMatch.matched) {
    return {
      status: "mismatch",
      extractedName: nameMatch.bestMatchedLine,
      detectedYob,
      nameSimilarity: nameMatch.similarity,
      mismatchReason: `Name on uploaded ${docLabel} does not match "${student.originalName}". Please upload this student's own ${docLabel}.`,
      checkedAt: new Date()
    };
  }

  return {
    status: "matched",
    extractedName: nameMatch.bestMatchedLine,
    detectedYob,
    nameSimilarity: nameMatch.similarity,
    mismatchReason: "",
    checkedAt: new Date()
  };
}
