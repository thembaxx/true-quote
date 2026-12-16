import { personalLoanLimitZar, readRand, termOptions } from "./entry-values";
export type DraftField = {
  start: number;
  end: number;
  label: string;
  amount: number;
  min: number;
  max: number;
  unit: string;
  money: boolean;
};
export function draftFields(text: string) {
  if (text.length > 1500) return [];
  const rows: DraftField[] = [];
  for (const match of text.matchAll(/\b(\d{1,3})\s+(adults?|children|child|months?|years?)\b/gi)) {
    const unit = match[2].toLowerCase();
    const people = /^(adult|child)/.test(unit);
    if (
      !people &&
      (!/\b(loans?|borrow|bonds?|mortgages?|repay)\b/i.test(text) ||
        /\byears? old\b/i.test(
          match[0] + text.slice(match.index + match[0].length, match.index + match[0].length + 4),
        ))
    )
      continue;
    const year = unit.startsWith("year");
    const terms = termOptions(text);
    const adult = unit.startsWith("adult");
    const amount = Number(match[1]);
    const min = people ? (adult ? 1 : 0) : Math.ceil(terms.min / (year ? 12 : 1));
    const max = people ? (adult ? 6 : 10) : Math.floor(terms.max / (year ? 12 : 1));
    if (amount < min || amount > max || /[.,\d-]$/.test(text.slice(0, match.index))) continue;
    rows.push({
      start: match.index,
      end: match.index + match[0].length,
      label: people ? (adult ? "Adults" : "Children") : "Term",
      amount,
      min,
      max,
      unit: people ? (adult ? "adult" : "child") : year ? "year" : "month",
      money: false,
    });
  }
  for (const match of text.matchAll(
    /\b(?:ZAR|R)\s*(?:\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d+)(?:[.,]\d{1,2})?(?!\w|[.,]\d|[ \u00a0\u202f]\d)/gi,
  )) {
    const amount = readRand(match[0]);
    if (amount === null) continue;
    const personal =
      /\bpersonal loans?\b/i.test(text) &&
      !/\b(?:monthly|per month|budget|income|fees?)\b/i.test(text) &&
      text.match(/\b(?:ZAR|R)\s*\d/gi)?.length === 1;
    rows.push({
      start: match.index,
      end: match.index + match[0].length,
      label: "Amount",
      amount,
      min: personal ? 1000 : 0,
      max: personal ? personalLoanLimitZar : 100_000_000,
      unit: "R",
      money: true,
    });
  }
  return rows
    .sort((a, b) => a.start - b.start)
    .filter((row, i, all) => !i || all[i - 1].end <= row.start);
}
export function applyDraftField(text: string, field: DraftField, input: string) {
  const n = field.money ? readRand(input) : /^\d+$/.test(input) ? Number(input) : null;
  if (n === null || n < field.min || n > field.max) return null;
  const word = n === 1 ? field.unit : field.unit === "child" ? "children" : field.unit + "s";
  return (
    text.slice(0, field.start) + (field.money ? "R" + n : n + " " + word) + text.slice(field.end)
  );
}
export function draftHint(text: string, followUp: boolean, medicalPlans = 0) {
  const q = text.trim().toLowerCase();
  if (q.length < 3 || q.length > 36) return "";
  const prompts = followUp
    ? [
        "Check my budget",
        "Compare with what I pay",
        ...(medicalPlans > 0 ? ["Is my hospital covered?"] : []),
        ...(medicalPlans > 1 ? ["Can GP visits change the ranking?"] : []),
      ]
    : [
        "Compare medical aid for ",
        "Compare car insurance for ",
        "Compare personal loans for ",
        "Compare home loans for ",
      ];
  return prompts.find((p) => p.toLowerCase().startsWith(q) && q !== p.trim().toLowerCase()) ?? "";
}
