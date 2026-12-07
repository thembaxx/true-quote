/**
 * Attribute-level diffing for one comparison section: what changes between the
 * options, what every option publishes the same way, and what a rate table did
 * not publish at all.
 *
 * Pure data in, pure data out. Nothing here prices anything or fills a gap: a
 * missing value stays missing, and the caller decides how to say so.
 *
 * Callers pass options of one category. Diffing across categories would compare
 * a medical waiting period with a loan term.
 */

export type CompareFormat = "money" | "text" | "count";

export interface ComparableAttribute {
  /** Stable identity across options, e.g. "monthlyZar". */
  key: string;
  /** What a person reads, e.g. "Monthly premium". */
  label: string;
  /** Lower comes first. Price-like attributes earn the lowest numbers. */
  importance: number;
  /** Excess, co-payment, waiting period: never dropped, even when equal. */
  regulated?: boolean;
  format: CompareFormat;
  value: string | number | null;
}

export interface ComparableOption {
  id: string;
  attributes: readonly ComparableAttribute[];
}

export interface AttributeDiff {
  key: string;
  label: string;
  importance: number;
  regulated: boolean;
  format: CompareFormat;
  /** One entry per compared option, in the order the options were given. */
  values: Record<string, string | number | null>;
  /** Options that did not publish this attribute. */
  missingIn: string[];
}

export interface ComparisonDiff {
  /** Not identical across every option, or not published everywhere. */
  differing: AttributeDiff[];
  /** Every option publishes it, with the same value. */
  shared: AttributeDiff[];
  /** The subset of `differing` where at least one option has no value. */
  missing: AttributeDiff[];
}

/**
 * One comparable form per value. Money compares on whole cents so 1249 and
 * 1249.0 are the same premium, while 1249.004 and 1249.006 are not.
 * Unparseable values compare as their trimmed text, never as zero.
 */
function normalise(format: CompareFormat, value: string | number): string | number {
  if (format === "money") {
    const amount =
      typeof value === "number" ? value : Number.parseFloat(value.replace(/[^\d.-]/g, ""));
    return Number.isFinite(amount) ? Math.round(amount * 100) : String(value).trim();
  }

  if (format === "count") {
    const count = typeof value === "number" ? value : Number.parseFloat(value);
    return Number.isFinite(count) ? count : String(value).trim();
  }

  return String(value).trim().replace(/\s+/g, " ");
}

function compareOrder(a: AttributeDiff, b: AttributeDiff): number {
  return (
    a.importance - b.importance || a.label.localeCompare(b.label) || a.key.localeCompare(b.key)
  );
}

export function diffOptions(options: readonly ComparableOption[]): ComparisonDiff {
  if (options.length === 0) return { differing: [], shared: [], missing: [] };

  const ids = options.map((option) => option.id);
  const byKey = new Map<
    string,
    { attribute: ComparableAttribute; values: Map<string, string | number | null> }
  >();

  for (const option of options) {
    const seen = new Set<string>();
    for (const attribute of option.attributes) {
      // A repeated key inside one option is a caller error; the first wins.
      if (seen.has(attribute.key)) continue;
      seen.add(attribute.key);

      let entry = byKey.get(attribute.key);
      if (!entry) {
        entry = { attribute, values: new Map() };
        byKey.set(attribute.key, entry);
      }
      entry.values.set(option.id, attribute.value);
    }
  }

  const differing: AttributeDiff[] = [];
  const shared: AttributeDiff[] = [];
  const missing: AttributeDiff[] = [];

  for (const { attribute, values } of byKey.values()) {
    const missingIn = ids.filter((id) => {
      const value = values.get(id);
      return value === null || value === undefined;
    });
    const present = ids
      .filter((id) => !missingIn.includes(id))
      .map((id) => values.get(id) as string | number);

    const identical =
      options.length > 1 &&
      missingIn.length === 0 &&
      present.every(
        (value) => normalise(attribute.format, value) === normalise(attribute.format, present[0]),
      );

    const diff: AttributeDiff = {
      key: attribute.key,
      label: attribute.label,
      importance: attribute.importance,
      regulated: Boolean(attribute.regulated),
      format: attribute.format,
      values: Object.fromEntries(ids.map((id) => [id, values.get(id) ?? null])),
      missingIn,
    };

    if (identical) shared.push(diff);
    else differing.push(diff);
    if (missingIn.length > 0) missing.push(diff);
  }

  differing.sort(compareOrder);
  shared.sort(compareOrder);
  missing.sort(compareOrder);

  return { differing, shared, missing };
}

/** One priced card as the section sees it, before any layout. */
export interface PriceFact {
  id: string;
  /** What a person would call this option; may be empty. */
  label: string;
  value: number;
  cadence: "month" | "year";
}

export interface PriceSummary {
  count: number;
  min: number;
  max: number;
  cadence: "month" | "year";
  allEqual: boolean;
  /** One label per cheapest option, de-duplicated. Empty when it has no name. */
  cheapest: string[];
}

/**
 * The explicit difference across a section's priced cards: the spread and the
 * cheapest option. Returns null when there is nothing honest to compare:
 * fewer than two priced cards, or a section that mixes a monthly premium with
 * an annual total.
 *
 * Works on whole cents, so 900.001 and 900.004 are the same price.
 */
export function summarisePrices(facts: readonly PriceFact[]): PriceSummary | null {
  const valid = facts.filter(
    (fact) =>
      Number.isFinite(fact.value) &&
      fact.value >= 0 &&
      (fact.cadence === "month" || fact.cadence === "year"),
  );
  if (valid.length < 2) return null;

  const cadence = valid[0].cadence;
  if (valid.some((fact) => fact.cadence !== cadence)) return null;

  const cents = valid.map((fact) => Math.round(fact.value * 100));
  const minCents = Math.min(...cents);
  const maxCents = Math.max(...cents);
  const cheapest = [
    ...new Set(
      valid
        .filter((fact, index) => cents[index] === minCents && fact.label)
        .map((fact) => fact.label),
    ),
  ];

  return {
    count: valid.length,
    min: minCents / 100,
    max: maxCents / 100,
    cadence,
    allEqual: minCents === maxCents,
    cheapest,
  };
}
