/**
 * Read labelled amounts from a quote, policy, letter or statement pasted or
 * uploaded inside an intake step. Deterministic, local-only, and scoped to the
 * fields this card actually asks. Nothing is applied until the person confirms
 * a row.
 */
import { readRand } from "@/lib/entry-values";
import type { FieldId } from "@/lib/intake";

export type IntakeImportMatch = {
  field: FieldId;
  /** Label printed on the document, e.g. "sum insured". */
  label: string;
  value: number;
};

export type IntakeImportResult = {
  matches: IntakeImportMatch[];
  /** Fields where two different figures appeared for the same role. */
  ambiguous: FieldId[];
};

const MONEY_FIELDS: readonly FieldId[] = [
  "monthlyIncome",
  "chronicSpend",
  "sumInsured",
  "loanAmount",
  "cardBalance",
  "cardPayment",
  "cardLimit",
];

export const INTAKE_IMPORT_FIELDS: readonly FieldId[] = [...MONEY_FIELDS, "loanTerm"];

export function canImportInto(fields: readonly FieldId[]): boolean {
  return fields.some((id) => INTAKE_IMPORT_FIELDS.includes(id));
}

const RULES: ReadonlyArray<{ field: FieldId; pattern: RegExp }> = [
  {
    field: "cardLimit",
    pattern: /\b(credit\s+limit|card\s+limit|spending\s+limit|limit)\b/,
  },
  {
    field: "cardBalance",
    pattern:
      /\b(card\s+balance|credit\s+card\s+balance|balance\s+owing|outstanding\s+balance|settlement\s+amount|amount\s+owing|outstanding|settlement|balance|owe|owed|owing)\b/,
  },
  {
    field: "cardPayment",
    pattern:
      /\b(monthly\s+(?:payment|repayment|instalment|installment)|minimum\s+payment|repayment|instalment|installment)\b/,
  },
  {
    field: "loanAmount",
    pattern:
      /\b(loan\s+amount|amount\s+financed|vehicle\s+price|purchase\s+price|bond\s+amount|home\s+loan|bond|principal|amount\s+borrowed|borrow|borrowed)\b/,
  },
  {
    field: "sumInsured",
    pattern:
      /\b(sum\s+insured|cover\s+amount|insured\s+amount|insured\s+for|cover\s+for|covered\s+for|cover)\b/,
  },
  {
    field: "monthlyIncome",
    pattern:
      /\b(monthly\s+income|gross\s+(?:monthly\s+)?(?:income|salary)|net\s+(?:monthly\s+)?(?:income|salary)|income|salary|earn|earned)\b/,
  },
  {
    field: "chronicSpend",
    pattern: /\b(chronic(?:\s+medication|\s+meds|\s+spend)?|medication\s+spend)\b/,
  },
];

const AMOUNT_RE =
  /(?:ZAR|R)\s*((?:\d{1,3}(?:[ ,\u00a0\u202f]\d{3})+|\d+)(?:[.,]\d{2})?)(?!\d|[.,]\d|[ \u00a0\u202f]\d{3})/gi;

function classify(before: string, fields: readonly FieldId[]): { field: FieldId; label: string } | null {
  const segment =
    before
      .split(/[\n.;:,]/)
      .map((part) => part.trim())
      .filter(Boolean)
      .pop() ?? before;
  const label = segment.toLowerCase().replace(/\s+/g, " ").trim();
  if (!label) return null;
  for (const rule of RULES) {
    if (!fields.includes(rule.field)) continue;
    const match = rule.pattern.exec(label);
    if (match) return { field: rule.field, label: match[0].replace(/\s+/g, " ") };
  }
  return null;
}

function parseTerm(text: string): number | null {
  const found = new Set<number>();
  const re = /\b(\d{1,3})\s*(years?|yrs?|months?)\b/gi;
  for (const match of text.matchAll(re)) {
    const index = match.index ?? 0;
    const before = text.slice(Math.max(0, index - 32), index).toLowerCase();
    if (!/\b(term|repay|period|over|loan|bond|months?|years?)\b/.test(before)) continue;
    const count = Number(match[1]);
    if (!Number.isFinite(count) || count <= 0) continue;
    const unit = match[2].toLowerCase();
    const months = unit.startsWith("y") ? count * 12 : count;
    if (months >= 6 && months <= 360) found.add(months);
  }
  return found.size === 1 ? [...found][0] : null;
}

/** Parse labelled figures for the fields this card asks. Never throws. */
export function parseIntakeImport(
  text: string,
  fields: readonly FieldId[],
): IntakeImportResult {
  const clipped = text.slice(0, 200_000);
  const byField = new Map<FieldId, Map<number, string>>();
  for (const match of clipped.matchAll(AMOUNT_RE)) {
    const value = readRand(match[1]);
    if (value === null || value <= 0) continue;
    const index = match.index ?? 0;
    const before = clipped.slice(Math.max(0, index - 80), index);
    const target = classify(before, fields);
    if (!target) continue;
    const values = byField.get(target.field) ?? new Map<number, string>();
    values.set(value, target.label);
    byField.set(target.field, values);
  }
  const matches: IntakeImportMatch[] = [];
  const ambiguous: FieldId[] = [];
  for (const [field, values] of byField) {
    const distinct = [...values.keys()];
    if (distinct.length === 1) {
      const value = distinct[0];
      matches.push({ field, label: values.get(value) ?? field, value });
    } else {
      ambiguous.push(field);
    }
  }
  if (fields.includes("loanTerm")) {
    const term = parseTerm(clipped);
    if (term !== null) matches.push({ field: "loanTerm", label: "term", value: term });
  }
  return { matches, ambiguous };
}
