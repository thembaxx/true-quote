/**
 * Deterministic word-to-number reading for short spoken answers such as
 * "four thousand five hundred", "four five zero zero" or "twelve point five".
 * Returns null when the words do not clearly name one figure, so the caller
 * can keep the transcript editable instead of guessing.
 */
const UNITS: Record<string, number> = {
  zero: 0,
  oh: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
};

const TENS: Record<string, number> = {
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
};

const SCALES: Record<string, number> = {
  hundred: 100,
  thousand: 1000,
  million: 1000000,
};

const SPOKEN_SCALES: Record<string, number> = {
  thousand: 1000,
  million: 1000000,
  mil: 1000000,
  mn: 1000000,
  m: 1000000,
  k: 1000,
};

const FILLER = new Set([
  "a",
  "an",
  "and",
  "about",
  "around",
  "approximately",
  "is",
  "it",
  "its",
  "only",
  "please",
  "rand",
  "rands",
  "r",
  "zar",
  "roughly",
]);

function parseIntegerWords(words: string[]): number | null {
  if (words.length === 0) return null;
  // A sequence of single digit words ("four five zero zero") is read as digits,
  // which is how people dictate a figure or a year.
  if (words.length > 1 && words.every((word) => word in UNITS && UNITS[word] <= 9)) {
    return Number(words.map((word) => UNITS[word]).join(""));
  }
  let total = 0;
  let current = 0;
  let seen = false;
  for (const word of words) {
    if (word in UNITS) {
      current += UNITS[word];
      seen = true;
    } else if (word in TENS) {
      current += TENS[word];
      seen = true;
    } else if (word === "hundred") {
      if (current === 0) current = 1;
      current *= 100;
      seen = true;
    } else if (word === "thousand" || word === "million") {
      if (current === 0) current = 1;
      total += current * SCALES[word];
      current = 0;
      seen = true;
    } else {
      return null;
    }
  }
  return seen ? total + current : null;
}

function trimNumber(value: number): string {
  const rounded = Math.round(value * 1e6) / 1e6;
  return String(rounded);
}

export function spokenNumberToDigits(input: string): string | null {
  const cleaned = input
    .toLowerCase()
    .replace(/[,\u00a0]/g, " ")
    .replace(/-/g, " ")
    .trim();
  if (!cleaned) return null;

  // A dictated numeric figure, with or without a currency prefix and an
  // optional spoken scale ("R1.2 million", "350k").
  const numeric = /^(?:(?:zar|r)\s*)?(\d+(?:\.\d+)?)\s*([a-z]+)?\s*(?:rands?|zar)?$/.exec(
    cleaned.replace(/\.$/, ""),
  );
  if (numeric) {
    const suffix = numeric[2];
    if (!suffix || suffix === "rand" || suffix === "rands" || suffix === "zar") {
      return numeric[1];
    }
    const scale = SPOKEN_SCALES[suffix];
    if (scale) return trimNumber(Number(numeric[1]) * scale);
    return null;
  }

  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const pointAt = rawTokens.findIndex((token) => token === "point" || token === "comma");
  const mainTokens = (pointAt >= 0 ? rawTokens.slice(0, pointAt) : rawTokens).filter(
    (token) => !FILLER.has(token),
  );
  const decimalTokens =
    pointAt >= 0 ? rawTokens.slice(pointAt + 1).filter((token) => !FILLER.has(token)) : [];

  // A spoken scale after a decimal ("one point two million") multiplies the
  // whole figure; a scale in the main words is already handled by the parser.
  let trailingScale = 1;
  const lastDecimal = decimalTokens.at(-1);
  if (lastDecimal && lastDecimal in SPOKEN_SCALES && SPOKEN_SCALES[lastDecimal] > 1) {
    if (!(lastDecimal in UNITS) && !(lastDecimal in TENS) && lastDecimal !== "hundred") {
      trailingScale = SPOKEN_SCALES[lastDecimal];
      decimalTokens.pop();
    }
  }

  const main = parseIntegerWords(mainTokens);
  if (main === null) return null;
  if (decimalTokens.length === 0) return trimNumber(main * trailingScale);

  let decimals = "";
  for (const token of decimalTokens) {
    if (token in UNITS && UNITS[token] <= 9) decimals += String(UNITS[token]);
    else if (/^\d+$/.test(token)) decimals += token;
    else return null;
  }
  if (!decimals) return trimNumber(main * trailingScale);
  const value = Number(`${main}.${decimals}`) * trailingScale;
  return trimNumber(value);
}

export function spokenNumberToValue(input: string): number | null {
  const digits = spokenNumberToDigits(input);
  if (digits === null) return null;
  const value = Number(digits);
  return Number.isFinite(value) ? value : null;
}
