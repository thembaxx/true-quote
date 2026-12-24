/**
 * Read a renewal letter or medical aid card on this device and suggest the
 * plan row and monthly contribution it appears to state.
 *
 * This is deliberately a suggestion, never an automatic fill: every match is
 * shown to the person for confirmation against the original before it touches
 * the check. Nothing is sent to a provider, saved, or handed to the model.
 */
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { readQuoteFile } from "@/lib/import-quote";

export interface RenewalLetterCandidate {
  planId: string;
  label: string;
  score: number;
}

export interface RenewalLetterParse {
  /** Set only when one table row matches the letter's scheme and option name. */
  planId: string | null;
  planLabel: string | null;
  /** Rows whose scheme or plan name appears in the text, best match first. */
  candidates: RenewalLetterCandidate[];
  /** The best monthly amount found, in rand, when it is unambiguous. */
  monthlyZar: number | null;
  /** Every distinct rand amount found for a monthly label, for the confirmation line. */
  amountOptions: number[];
  /** True when the scheme matched but the option name did not match a table row. */
  schemeOnly: boolean;
}

const MAX_TEXT = 200_000;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** Reads a rand amount as people type it: "5200", "R5 200", "R5,200", "5 200,50". */
export function parseRandInput(text: string): number | null {
  const cleaned = text.replace(/[Rr\s\u00a0\u202f]/g, "");
  if (!/^\d[\d.,]*$/.test(cleaned)) return null;
  const lastComma = cleaned.lastIndexOf(",");
  const lastDot = cleaned.lastIndexOf(".");
  let normalized: string;
  if (lastComma !== -1 && lastDot !== -1) {
    normalized =
      lastComma > lastDot
        ? cleaned.replace(/\./g, "").replace(",", ".")
        : cleaned.replace(/,/g, "");
  } else if (lastComma !== -1) {
    const parts = cleaned.split(",");
    const tail = parts[parts.length - 1] ?? "";
    if (parts.some((part) => part === "" || !/^\d+$/.test(part))) {
      normalized = "";
    } else if (parts.length === 2 && tail.length !== 3) {
      normalized = `${parts[0]}.${tail}`;
    } else if (parts.slice(1).every((part) => part.length === 3)) {
      normalized = parts.join("");
    } else {
      normalized = "";
    }
  } else {
    normalized = cleaned;
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function normalizeWords(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normalizeCompact(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function matchPlans(text: string): {
  planId: string | null;
  planLabel: string | null;
  candidates: RenewalLetterCandidate[];
  schemeOnly: boolean;
} {
  const words = ` ${normalizeWords(text)} `;
  const compact = normalizeCompact(text);
  const candidates: RenewalLetterCandidate[] = [];
  for (const plan of MEDICAL_PLANS) {
    const schemeWords = normalizeWords(plan.scheme);
    const planWords = normalizeWords(plan.plan);
    const schemeFound =
      words.includes(` ${schemeWords} `) || compact.includes(normalizeCompact(plan.scheme));
    const planFound = planWords.length >= 3 && compact.includes(normalizeCompact(plan.plan));
    const combinedWords = `${schemeWords} ${planWords}`;
    const combinedFound =
      words.includes(` ${combinedWords} `) ||
      compact.includes(normalizeCompact(plan.scheme + plan.plan));
    let score = 0;
    if (combinedFound) score = 3;
    else if (schemeFound && planFound) score = 3;
    else if (planFound) score = 2;
    else if (schemeFound) score = 1;
    if (score > 0) {
      candidates.push({ planId: plan.id, label: `${plan.scheme} ${plan.plan}`, score });
    }
  }
  candidates.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label));
  const top = candidates.filter((candidate) => candidate.score === candidates[0]?.score);
  const confident =
    candidates.length > 0 &&
    candidates[0].score >= 2 &&
    top.length === 1 &&
    top[0].planId === candidates[0].planId;
  const chosen = confident ? candidates[0] : null;
  return {
    planId: chosen?.planId ?? null,
    planLabel: chosen?.label ?? null,
    candidates,
    schemeOnly: candidates.length > 0 && candidates[0].score === 1,
  };
}

interface AmountHit {
  value: number;
  score: number;
  index: number;
}

const RAND_AMOUNT =
  /(?:ZAR|R)\s*((?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:[.,]\d{2})?)(?![\d.,])/gi;

function amountLabelScore(before: string): number {
  const label =
    /(?:total\s+(?:monthly\s+)?(?:premium|contribution|payment|instalment)|monthly\s+(?:premium|contribution|payment|instalment)|amount\s+due|you\s+pay|premium|contribution|instalment)\b[^.\n]{0,24}$/i;
  const window = before.slice(-72);
  const match = label.exec(window);
  if (!match) return 0;
  const phrase = match[0].toLowerCase();
  if (/total|amount due|monthly/.test(phrase)) return 3;
  return 2;
}

function findAmounts(text: string): {
  monthlyZar: number | null;
  amountOptions: number[];
} {
  const hits: AmountHit[] = [];
  for (const match of text.matchAll(RAND_AMOUNT)) {
    const value = parseRandInput(match[1]);
    if (value === null || value < 1 || value > 1_000_000) continue;
    const index = match.index ?? 0;
    const before = text.slice(Math.max(0, index - 80), index);
    hits.push({ value, score: amountLabelScore(before), index });
  }
  const labelled = hits.filter((hit) => hit.score > 0);
  const pool = labelled.length > 0 ? labelled : hits;
  if (pool.length === 0) return { monthlyZar: null, amountOptions: [] };
  const topScore = Math.max(...pool.map((hit) => hit.score));
  const top = pool.filter((hit) => hit.score === topScore);
  const options = [...new Set(top.map((hit) => hit.value))];
  // More than one different amount tied at the strongest label is ambiguous:
  // do not pick one for the person, let them type or confirm the right figure.
  if (options.length !== 1) {
    return { monthlyZar: null, amountOptions: options };
  }
  return { monthlyZar: options[0], amountOptions: options };
}

/** Deterministic parse of renewal-letter or card text. Never throws. */
export function parseRenewalLetter(text: string): RenewalLetterParse {
  const clipped = text.slice(0, MAX_TEXT);
  const plan = matchPlans(clipped);
  const amounts = findAmounts(clipped);
  return {
    ...plan,
    monthlyZar: amounts.monthlyZar,
    amountOptions: amounts.amountOptions,
  };
}

/**
 * Read a photo, PDF, TXT or CSV renewal document on this device and return
 * its plain text for deterministic matching. Scans need the on-device OCR
 * reader, downloaded only when a photo or image-only page is chosen.
 */
export async function readRenewalText(
  file: File,
  progress: (message: string) => void = () => {},
  signal?: AbortSignal,
): Promise<string> {
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Choose a file under 10 MB.");
  if (/\.(txt|csv)$/i.test(file.name)) {
    const text = await file.text();
    signal?.throwIfAborted();
    return text.slice(0, MAX_TEXT);
  }
  if (/\.pdf$/i.test(file.name)) {
    const pages: string[] = [];
    await readQuoteFile(file, progress, signal, true, (text, page) => {
      pages[page - 1] = text;
    });
    return pages.filter(Boolean).join("\n").slice(0, MAX_TEXT);
  }
  const isImage =
    /\.(png|jpe?g|webp|bmp)$/i.test(file.name) || file.type.toLowerCase().startsWith("image/");
  if (!isImage) {
    throw new Error("Choose a renewal letter or card as a photo, PDF, TXT or CSV.");
  }
  progress("Loading the on-device text reader...");
  const { createWorker, OEM } = await import("tesseract.js");
  signal?.throwIfAborted();
  const worker = await createWorker("eng", OEM.LSTM_ONLY, {
    workerPath: "/api/ocr/worker.js",
    corePath: "/api/ocr/core.js",
    langPath: "/api/ocr",
    workerBlobURL: false,
    cacheMethod: "none",
  });
  const cancel = () => {
    void worker.terminate().catch(() => {});
  };
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    signal?.throwIfAborted();
    progress("Reading the letter on this device...");
    const result = await worker.recognize(file);
    return String(result.data.text ?? "").slice(0, MAX_TEXT);
  } finally {
    signal?.removeEventListener("abort", cancel);
    await worker.terminate().catch(() => {});
  }
}
