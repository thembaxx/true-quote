/**
 * Deterministic reading of short spoken birth dates such as
 * "12 May 1990" or "May 12 1990". Returns ISO (YYYY-MM-DD) only when the
 * transcript names one real calendar date; otherwise null so the person can
 * keep typing in the date field.
 */
const MONTHS: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

const pad = (value: number) => String(value).padStart(2, "0");

function buildIso(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function spokenDateToIso(input: string): string | null {
  const cleaned = input
    .toLowerCase()
    .replace(/[,]/g, " ")
    .replace(/\b(\d{1,2})(st|nd|rd|th)\b/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;
  const tokens = cleaned.split(" ");
  const monthIndex = tokens.findIndex((token) => token in MONTHS);
  if (monthIndex >= 0) {
    const month = MONTHS[tokens[monthIndex]];
    const numbers = tokens
      .filter((_, index) => index !== monthIndex)
      .map((token) => (/^\d+$/.test(token) ? Number(token) : NaN))
      .filter((value) => Number.isFinite(value));
    if (numbers.length !== 2) return null;
    const year = numbers.find((value) => value >= 1000 && value <= 2100);
    const day = numbers.find((value) => value >= 1 && value <= 31 && value !== year);
    if (year === undefined || day === undefined) return null;
    return buildIso(year, month, day);
  }
  // Numeric fallback: "12 05 1990" or "12/05/1990", day first.
  const numeric = cleaned.match(/^(\d{1,2})[ /.-](\d{1,2})[ /.-](\d{4})$/);
  if (!numeric) return null;
  return buildIso(Number(numeric[3]), Number(numeric[2]), Number(numeric[1]));
}
