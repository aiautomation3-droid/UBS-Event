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
    sharedWorkerPromise = createWorker(["eng", "tel", "mar"], 1, {
      cachePath: TESSDATA_DIR
    })
      .catch(() =>
        createWorker(["eng", "tel"], 1, {
          cachePath: TESSDATA_DIR
        })
      )
      .catch(() =>
        createWorker(["eng", "mar"], 1, {
          cachePath: TESSDATA_DIR
        })
      )
      .catch(() =>
        createWorker("eng", 1, {
          cachePath: TESSDATA_DIR
        })
      )
      .catch((err) => {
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

const DEVA_VOWELS = {
  "अ": "a",
  "आ": "aa",
  "इ": "i",
  "ई": "ee",
  "उ": "u",
  "ऊ": "oo",
  "ऋ": "ri",
  "ए": "e",
  "ऐ": "ai",
  "ओ": "o",
  "औ": "au",
  "अं": "an",
  "अः": "ah"
};

const DEVA_CONSONANTS = {
  "क": "k",
  "ख": "kh",
  "ग": "g",
  "घ": "gh",
  "ङ": "n",
  "च": "ch",
  "छ": "chh",
  "ज": "j",
  "झ": "jh",
  "ञ": "ny",
  "ट": "t",
  "ठ": "th",
  "ड": "d",
  "ढ": "dh",
  "ण": "n",
  "त": "t",
  "थ": "th",
  "द": "d",
  "ध": "dh",
  "न": "n",
  "प": "p",
  "फ": "ph",
  "ब": "b",
  "भ": "bh",
  "म": "m",
  "य": "y",
  "र": "r",
  "ल": "l",
  "ळ": "l",
  "व": "v",
  "श": "sh",
  "ष": "sh",
  "स": "s",
  "ह": "h",
  "क्ष": "ksh",
  "ज्ञ": "dny"
};

const DEVA_MATRAS = {
  "ा": "a",
  "ि": "i",
  "ी": "i",
  "ु": "u",
  "ू": "u",
  "ृ": "ri",
  "े": "e",
  "ै": "ai",
  "ो": "o",
  "ौ": "au",
  "ॅ": "e",
  "ॉ": "o"
};

const DEVA_SIGNS = {
  "ं": "n",
  "ँ": "n",
  "ः": "h"
};

const DEVA_DIGITS = {
  "०": "0",
  "१": "1",
  "२": "2",
  "३": "3",
  "४": "4",
  "५": "5",
  "६": "6",
  "७": "7",
  "८": "8",
  "९": "9"
};

const TELUGU_VOWELS = {
  "అ": "a",
  "ఆ": "aa",
  "ఇ": "i",
  "ఈ": "ee",
  "ఉ": "u",
  "ఊ": "oo",
  "ఋ": "ri",
  "ౠ": "ri",
  "ఎ": "e",
  "ఏ": "e",
  "ఐ": "ai",
  "ఒ": "o",
  "ఓ": "o",
  "ఔ": "au"
};

const TELUGU_CONSONANTS = {
  "క": "k",
  "ఖ": "kh",
  "గ": "g",
  "ఘ": "gh",
  "ఙ": "n",
  "చ": "ch",
  "ఛ": "chh",
  "జ": "j",
  "ఝ": "jh",
  "ఞ": "ny",
  "ట": "t",
  "ఠ": "th",
  "డ": "d",
  "ఢ": "dh",
  "ణ": "n",
  "త": "t",
  "థ": "th",
  "ద": "d",
  "ధ": "dh",
  "న": "n",
  "ప": "p",
  "ఫ": "ph",
  "బ": "b",
  "భ": "bh",
  "మ": "m",
  "య": "y",
  "ర": "r",
  "ఱ": "r",
  "ల": "l",
  "ళ": "l",
  "ఴ": "l",
  "వ": "v",
  "శ": "sh",
  "ష": "sh",
  "స": "s",
  "హ": "h"
};

const TELUGU_MATRAS = {
  "ా": "a",
  "ి": "i",
  "ీ": "i",
  "ు": "u",
  "ూ": "u",
  "ృ": "ri",
  "ౄ": "ri",
  "ె": "e",
  "ే": "e",
  "ై": "ai",
  "ొ": "o",
  "ో": "o",
  "ౌ": "au"
};

const TELUGU_SIGNS = {
  "ం": "n",
  "ఁ": "n",
  "ః": "h"
};

const TELUGU_DIGITS = {
  "౦": "0",
  "౧": "1",
  "౨": "2",
  "౩": "3",
  "౪": "4",
  "౫": "5",
  "౬": "6",
  "౭": "7",
  "౮": "8",
  "౯": "9"
};

const SCRIPT_TABLES = [
  {
    vowels: DEVA_VOWELS,
    consonants: DEVA_CONSONANTS,
    matras: DEVA_MATRAS,
    signs: DEVA_SIGNS,
    digits: DEVA_DIGITS,
    viramas: new Set(["्", "़"])
  },
  {
    vowels: TELUGU_VOWELS,
    consonants: TELUGU_CONSONANTS,
    matras: TELUGU_MATRAS,
    signs: TELUGU_SIGNS,
    digits: TELUGU_DIGITS,
    viramas: new Set(["్", "ౕ", "ౖ"])
  }
];

function transliterateAbugida(input, { vowels, consonants, matras, signs, digits, viramas }) {
  const chars = Array.from(String(input || ""));
  let out = "";

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (ch in digits) {
      out += digits[ch];
      continue;
    }
    if (viramas.has(ch)) {
      continue;
    }
    if (ch in vowels) {
      out += vowels[ch];
      continue;
    }
    if (ch in signs) {
      out += signs[ch];
      continue;
    }
    if (ch in matras) {
      out += matras[ch];
      continue;
    }
    if (ch in consonants) {
      out += consonants[ch];
      const next = chars[i + 1];
      const isNextMatraOrHalant =
        viramas.has(next) || (next && next in matras);
      const isNextConsonant = next && next in consonants;
      // Insert implicit 'a' vowel between adjacent consonants inside a word
      if (!isNextMatraOrHalant && isNextConsonant) {
        out += "a";
      }
      continue;
    }
    out += ch;
  }

  return out;
}

/**
 * Transliterates Devanagari (Marathi/Hindi) script into phonetic Latin characters
 * so Devanagari ID/Aadhaar cards match English student names cleanly.
 */
export function transliterateDevanagariToLatin(input) {
  return transliterateAbugida(input, SCRIPT_TABLES[0]);
}

/**
 * Transliterates Telugu and Devanagari (Marathi/Hindi) scripts into phonetic Latin characters
 * so regional-language ID/Aadhaar cards match English student names cleanly.
 */
export function transliterateIndicToLatin(input) {
  let out = String(input || "");
  for (const table of SCRIPT_TABLES) {
    out = transliterateAbugida(out, table);
  }
  return out;
}

function normalizeWords(value) {
  const stopWords = new Set([
    "mr",
    "mrs",
    "ms",
    "miss",
    "kumari",
    "shri",
    "smt",
    "dr",
    "nav",
    "name",
    "peru",
    "tandri",
    "tedi",
    "puttina",
    "janma",
    "chirunama",
    "purushudu",
    "stree",
    "mahila"
  ]);
  const latinized = transliterateIndicToLatin(value);
  return latinized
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

  const uniqueCandidates = [...new Set(candidateNames.map((n) => String(n || "").trim()).filter(Boolean))];

  for (const candidate of uniqueCandidates) {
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
      if (bestWordScore >= 68) {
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

    // Also handle Indian Aadhaar/ID format (First Middle Last) matching First + Last names
    if (targetTokens.length === 2 && allOcrWords.length >= 3) {
      for (let i = 0; i <= allOcrWords.length - 3; i += 1) {
        const skippedMiddlePhrase = `${allOcrWords[i]} ${allOcrWords[i + 2]}`;
        const sim = computePhraseSimilarity(candidate, skippedMiddlePhrase);
        if (sim > bestPhraseScore) {
          bestPhraseScore = sim;
          bestMatchedLine = `${allOcrWords[i]} ${allOcrWords[i + 1]} ${allOcrWords[i + 2]}`;
        }
      }
    }

    const requiredTokens = targetTokens.length >= 2 ? 2 : 1;
    const isMatched =
      matchedTokens >= requiredTokens ||
      bestPhraseScore >= 72 ||
      (targetTokens.length >= 2 && matchedTokens >= 1 && avgTokenScore >= 78);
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
 * Extracts readable text from an image buffer (local Tesseract eng+tel+mar) or PDF buffer.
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
    .resize({ width: 1800, withoutEnlargement: false })
    .grayscale()
    .normalize()
    .sharpen({ sigma: 1 })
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
  const safe = transliterateIndicToLatin(String(text || ""));
  const dobMatch = safe.match(/(?:DOB|D\.O\.B|Birth|YOB|Year|Janma|Puttina|Tedi)[^\d]{0,20}(?:[0-3]?\d[\/\-.][01]?\d[\/\-.])?(200[5-9]|201[0-9]|202[0-2])/i);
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
 * Verifies an uploaded Aadhaar Card or School ID Card against the student's registered or edited details.
 */
export async function verifyDocumentAgainstStudent({
  buffer,
  realType,
  docType,
  student,
  candidateNames = []
}) {
  const docLabel = docType === "aadhaar" ? "Aadhaar Card" : "School ID Card";
  const rawTargets =
    Array.isArray(candidateNames) && candidateNames.length
      ? candidateNames
      : [student.name, student.originalName];
  const mergedCandidates = rawTargets
    .map((n) => String(n || "").trim())
    .filter(Boolean);
  const displayTarget = mergedCandidates[0] || student.originalName || student.name;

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

  const alphaOnly = transliterateIndicToLatin(extractedText).replace(/[^a-zA-Z0-9]/g, "");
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
  const nameMatch = matchNameAgainstOcrText(extractedText, mergedCandidates);

  if (!nameMatch.matched) {
    return {
      status: "mismatch",
      extractedName: nameMatch.bestMatchedLine,
      detectedYob,
      nameSimilarity: nameMatch.similarity,
      mismatchReason: `Name on uploaded ${docLabel} does not match "${displayTarget}". Please upload this student's own ${docLabel}.`,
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
