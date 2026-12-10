import { formatZar } from "@/lib/engine/money";

/**
 * The details a priced turn actually ran on, as chips a person can scan.
 *
 * These are read from the tool inputs of the turn, not from the profile, so a
 * chip can only state a value an engine really used. They say "used", not
 * "assumed": the turn does not record whether a value came from the person or
 * from a default, and guessing would be worse than saying less.
 *
 * Income, budget and age are deliberately absent. A budget is a share of
 * income, so showing it would leak the income the transcript redacts; age is
 * derived from a date of birth and already prices the cover on its own.
 */

export interface AssumptionChip {
  key: string;
  label: string;
}

/** Stable display order: household, then cover, then borrowing. */
const ORDER = [
  "adults",
  "children",
  "sumInsuredZar",
  "principalZar",
  "termMonths",
  "desiredLimitZar",
] as const;

function whole(value: unknown): number | null {
  const number =
    typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isInteger(number) && number >= 0 ? number : null;
}

function positiveMoney(value: unknown): number | null {
  const number = typeof value === "number" ? value : Number.NaN;
  return Number.isFinite(number) && number > 0 ? number : null;
}

export function assumptionChips(inputs: readonly Record<string, unknown>[]): AssumptionChip[] {
  const chips = new Map<string, AssumptionChip>();
  const add = (key: string, label: string) => {
    if (!chips.has(key)) chips.set(key, { key, label });
  };

  for (const input of inputs) {
    const adults = whole(input.adults);
    if (adults !== null && adults >= 1) {
      add("adults", `${adults} adult${adults === 1 ? "" : "s"}`);
    }

    const children = whole(input.children);
    if (children !== null) {
      add(
        "children",
        children === 0 ? "no children" : `${children} ${children === 1 ? "child" : "children"}`,
      );
    }

    const sumInsured = positiveMoney(input.sumInsuredZar);
    if (sumInsured !== null) add("sumInsuredZar", `${formatZar(sumInsured)} cover`);

    const principal = positiveMoney(input.principalZar);
    if (principal !== null) add("principalZar", `${formatZar(principal)} loan`);

    const term = whole(input.termMonths);
    if (term !== null && term > 0) add("termMonths", `${term} months`);

    const desiredLimit = positiveMoney(input.desiredLimitZar);
    if (desiredLimit !== null) add("desiredLimitZar", `${formatZar(desiredLimit)} card limit`);
  }

  return [...chips.values()].sort(
    (a, b) =>
      ORDER.indexOf(a.key as (typeof ORDER)[number]) -
      ORDER.indexOf(b.key as (typeof ORDER)[number]),
  );
}
