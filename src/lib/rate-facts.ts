import { INSURANCE_PLANS } from "./data/insurance-plans";
import { formatZar } from "@/lib/engine/money";
import { rateCardFor } from "./rate-history";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-12-01" -> "1 Dec 2026", without a locale that could differ by runtime. */
export function formatRateDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day || month < 1 || month > 12) return iso;
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

export interface RateFact {
  label: string;
  value: string;
}

type FactKind = "zar" | "pct" | "count" | "months" | "years";

const ROW_FACTS: readonly [string, string, FactKind][] = [
  ["principalMonthlyZar", "Principal member a month", "zar"],
  ["adultDependantMonthlyZar", "Adult dependant a month", "zar"],
  ["childMonthlyZar", "Child dependant a month", "zar"],
  ["childRateBelowAge", "Child rate below age", "count"],
  ["maxChargedChildren", "Charged children up to", "count"],
  ["gpCopayZar", "GP co-payment", "zar"],
  ["specialistCopayZar", "Specialist co-payment", "zar"],
  ["admissionCopayZar", "Hospital admission co-payment", "zar"],
  ["excessZar", "Excess per claim", "zar"],
  ["annualRatePct", "Interest rate a year", "pct"],
  ["initiationFeeZar", "Initiation fee before the cap", "zar"],
  ["serviceFeeZar", "Service fee before the cap", "zar"],
  ["minPrincipalZar", "Minimum loan", "zar"],
  ["maxPrincipalZar", "Maximum loan", "zar"],
  ["maxTermMonths", "Maximum term", "months"],
  ["monthlyFeeZar", "Monthly fee", "zar"],
  ["annualFeeZar", "Annual fee", "zar"],
  ["minLimitZar", "Minimum limit", "zar"],
  ["maxLimitZar", "Maximum limit", "zar"],
];

function formatFact(value: number, kind: FactKind): string {
  if (kind === "zar") return formatZar(value);
  if (kind === "pct") return `${value}%`;
  if (kind === "months") return `${value} months`;
  if (kind === "years") return `${value} years`;
  return String(value);
}

/**
 * The exact rate-table row behind a product, in words a reader can check:
 * the published row fields, then the publisher, source type, date and version.
 * Only fields the row carries are returned; nothing is derived from a price.
 */
export function rateRowFacts(productId: string): RateFact[] {
  const source = rateCardFor(productId);
  if (!source) return [];
  const row = source.meta as unknown as Record<string, unknown>;
  const facts: RateFact[] = [];
  const insurance = INSURANCE_PLANS.find((plan) => plan.id === productId);
  if (insurance) {
    facts.push({ label: "Conditions", value: insurance.finePrintCatch });
    for (const [low, high, premium] of insurance.bands)
      facts.push({
        label: formatZar(low) + " to " + formatZar(high),
        value: formatZar(premium) + " a month",
      });
  }
  for (const [key, label, kind] of ROW_FACTS) {
    const value = row[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      if (
        productId.endsWith("-home-loan") &&
        ["minPrincipalZar", "maxPrincipalZar", "maxTermMonths"].includes(key)
      )
        continue;
      const field =
        productId.endsWith("-home-loan") && key === "annualRatePct"
          ? "SARB prime scenario"
          : key === "initiationFeeZar" && productId.endsWith("-home-loan")
            ? "Upfront initiation fee"
            : label;
      facts.push({ label: field, value: formatFact(value, kind) });
    }
  }
  for (const [key, label] of [
    ["dayToDayNote", "Day-to-day cover"],
    ["waitingPeriodNote", "Waiting periods"],
  ] as const) {
    const value = row[key];
    if (typeof value === "string" && value) facts.push({ label, value });
  }
  facts.push(
    { label: "Publisher", value: source.publisher },
    { label: "Source", value: source.published ? "Published rate card" : "Indicative dataset" },
    insurance?.reviewedOn
      ? { label: "Reviewed", value: formatRateDate(insurance.reviewedOn) }
      : { label: "Effective", value: formatRateDate(source.meta.effectiveFrom) },
    { label: "Version", value: source.meta.rateCardVersion },
  );
  return facts;
}

/**
 * Whether a quote saved with a rate-row snapshot now sits behind a different
 * row. Saved snapshots are compared with the current row by version and
 * effective date; an older save without a snapshot stays silent rather than
 * guessing. Reopening always re-prices against the current row.
 */
export function savedQuoteRateNotice(quote: {
  productId: string;
  rateCardVersion?: string;
  effectiveFrom?: string;
}): string | null {
  if (!quote.rateCardVersion || !quote.effectiveFrom) return null;
  const current = rateCardFor(quote.productId);
  if (!current) return "This product is no longer in the current rate table";
  if (
    current.meta.rateCardVersion === quote.rateCardVersion &&
    current.meta.effectiveFrom === quote.effectiveFrom
  ) {
    return null;
  }
  return current.published
    ? "New rates are out since you saved this. Reopen to check current terms."
    : "Rates were revalidated since you saved this. Reopen to check current terms.";
}
