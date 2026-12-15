/** Keep decimal punctuation distinct from grouping. Reject ambiguous or partial values. */
export function readRand(text: string): number | null {
  const digits = text.trim().replace(/^(?:ZAR|R)\s*/i, "");
  if (!/^(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d{1,2})?$/.test(digits)) return null;
  const amount = Number(digits.replace(/\s/g, "").replace(",", "."));
  return amount <= 100_000_000 ? amount : null;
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
