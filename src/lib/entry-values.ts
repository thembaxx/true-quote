/**
 * Read a rand amount the way people type or paste it: "5200", "R5 200",
 * "R5,200", "5 200,50", "R1.2m", "350k", "1,2 million", "5200 p/m".
 *
 * Returns null when the text is not a single unambiguous rand amount, so a
 * pasted sentence ("about 5k") or a malformed figure never silently becomes a
 * different number. Shorthand can be confirmed by the caller's formatted echo.
 */
export function readRand(text: string): number | null {
  if (typeof text !== "string") return null;
  let value = text.trim().toLowerCase();
  if (!value) return null;
  value = value.replace(/^(?:zar|r)\s*/i, "").trim();
  // Trailing per-month units are common when pasting from a statement or message.
  value = value.replace(/\s*(?:p\/?m|per\s*month|\/\s*month)\s*$/i, "").trim();
  if (!value) return null;

  let multiplier = 1;
  const shorthand = /^(.+?)\s*(thousand|million|mil|mn|m|k)$/i.exec(value);
  if (shorthand) {
    value = shorthand[1].trim();
    multiplier = /^(?:k|thousand)$/i.test(shorthand[2]) ? 1_000 : 1_000_000;
  }

  // Normalise narrow/non-breaking spaces before validating grouping.
  value = value.replace(/[\u00a0\u202f]/g, " ").trim();
  if (!/^\d[\d\s.,]*$/.test(value)) return null;

  // Spaces are only valid as thousands separators: 1 200 000 or 5 200,50.
  if (value.includes(" ")) {
    if (!/^\d{1,3}(?: \d{3})+(?:[.,]\d{1,2})?$/.test(value)) return null;
    value = value.replace(/\s/g, "");
  }

  const lastComma = value.lastIndexOf(",");
  const lastDot = value.lastIndexOf(".");
  let normalized = "";
  if (lastComma !== -1 && lastDot !== -1) {
    // Both separators present: the later one is the decimal point, the other groups.
    const decimalAt = Math.max(lastComma, lastDot);
    const grouping = decimalAt === lastComma ? "." : ",";
    const integer = value.slice(0, decimalAt);
    const fraction = value.slice(decimalAt + 1);
    if (grouping === ".") {
      if (!/^\d{1,3}(?:\.\d{3})+$/.test(integer)) return null;
    } else if (!/^\d{1,3}(?:,\d{3})+$/.test(integer)) return null;
    if (!/^\d{1,2}$/.test(fraction)) return null;
    normalized = integer.replace(grouping === "." ? /\./g : /,/g, "") + "." + fraction;
  } else if (lastComma !== -1) {
    const parts = value.split(",");
    if (parts.some((part) => part === "" || !/^\d+$/.test(part))) return null;
    if (parts.length === 2) {
      const tail = parts[1];
      if (tail.length === 3 && parts[0].length >= 1 && parts[0].length <= 3) {
        normalized = parts.join("");
      } else if (tail.length <= 2) {
        normalized = `${parts[0]}.${tail}`;
      } else return null;
    } else if (parts.slice(1).every((part) => part.length === 3) && parts[0].length <= 3) {
      normalized = parts.join("");
    } else return null;
  } else if (lastDot !== -1) {
    const parts = value.split(".");
    if (parts.some((part) => part === "" || !/^\d+$/.test(part))) return null;
    if (parts.length === 2) {
      // A single dot with three trailing digits is ambiguous; keep rejecting it.
      if (parts[1].length > 2) return null;
      normalized = `${parts[0]}.${parts[1]}`;
    } else if (parts.slice(1).every((part) => part.length === 3) && parts[0].length <= 3) {
      normalized = parts.join("");
    } else return null;
  } else {
    normalized = value;
  }

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const amount = (Number(normalized) * multiplier);
  if (!Number.isFinite(amount)) return null;
  const rounded = Math.round(amount * 100) / 100;
  return rounded <= 100_000_000 ? rounded : null;
}

export const personalLoanLimitZar = 500_000;
export const terms = {
  personal: { min: 6, max: 72, choices: [6, 12, 24, 36, 48, 60, 72] },
  home: { min: 12, max: 360, choices: [120, 180, 240, 300, 360] },
  either: { min: 6, max: 360, choices: [12, 36, 60, 180, 240, 360] },
};
export function termOptions(question = "") {
  const home = /\b(home loans?|mortgages?|bonds?)\b/i.test(question);
  const personal = /\bpersonal loans?\b/i.test(question);
  return home === personal ? terms.either : home ? terms.home : terms.personal;
}

/** Clean a pasted rand value into a plain draft string for the input. */
export function cleanRandPaste(text: string): string {
  const parsed = readRand(text);
  if (parsed !== null) return String(parsed);
  return text
    .replace(/^\s*(?:zar|r)\s*/i, "")
    .replace(/[\u00a0\u202f\s]+/g, "")
    .replace(/[^0-9.,]/g, "")
    .replace(/[.,]+$/, "");
}