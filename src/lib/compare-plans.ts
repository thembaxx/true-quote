import type { DeckCardRow } from "@/components/deck-context";
import { TIER_LABEL } from "@/lib/compare-attributes";
import { formatZar } from "@/lib/engine/money";
import { formatRateDate } from "@/lib/rate-facts";
import { rateCardFor } from "@/lib/rate-history";

/** Maximum number of plans that can be contrasted side by side at once. */
export const MAX_COMPARE_PLANS = 4;

export interface CompareAttributeRow {
  key: string;
  label: string;
  values: string[];
  numeric?: boolean;
  /** True when the row holds exact source/effective-date provenance. */
  isSource?: boolean;
}

export interface ComparePriceRow {
  label: "Monthly" | "Annual";
  period: "month" | "year";
  amounts: number[];
  formatted: string[];
  lowestAmount: number;
  deltasFromLowest: string[];
  isLowest: boolean[];
  allEqual: boolean;
}

export interface BuiltComparison {
  cadence: "monthly" | "annual";
  comparableAnnual: boolean;
  catches: string[];
  priceRow: ComparePriceRow;
  rows: CompareAttributeRow[];
  hiddenIdenticalCount: number;
}

function moneyOrDash(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? formatZar(value) : "Not listed";
}

function pctOrDash(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value) ? `${value}%` : "Not listed";
}

function textOrDash(value: string | undefined): string {
  return value && value.trim() ? value.trim() : "Not listed";
}

function sourceLabel(productId: string): string {
  const source = rateCardFor(productId);
  if (!source) return "Source not listed";
  const kind = source.published ? "Rate card" : "Indicative dataset";
  return `${kind}, ${formatRateDate(source.meta.effectiveFrom)}`;
}

/**
 * Pure side-by-side matrix builder for up to four registered plans.
 * Every figure and term comes verbatim from the plans' verified card rows;
 * missing attributes are explicitly labelled "Not listed".
 */
export function buildComparisonMatrix(
  plans: readonly DeckCardRow[],
  requestedCadence: "monthly" | "annual",
  diffOnly: boolean,
): BuiltComparison {
  const comparableAnnual =
    plans.length > 0 &&
    plans.every((p) => typeof p.annualFigureZar === "number" && Number.isFinite(p.annualFigureZar));
  const cadence: "monthly" | "annual" =
    requestedCadence === "annual" && comparableAnnual ? "annual" : "monthly";

  const amounts = plans.map((p) =>
    cadence === "annual" ? (p.annualFigureZar as number) : p.monthlyZar,
  );
  const lowestAmount = amounts.length > 0 ? Math.min(...amounts) : 0;
  const allEqual = amounts.every((v) => Math.round((v - lowestAmount) * 100) === 0);
  const isLowest = amounts.map((v) => !allEqual && Math.round((v - lowestAmount) * 100) === 0);
  const deltasFromLowest = amounts.map((v) => {
    const diff = Math.round((v - lowestAmount) * 100) / 100;
    if (allEqual || diff <= 0) return "";
    return `+${formatZar(diff)}`;
  });

  const priceRow: ComparePriceRow = {
    label: cadence === "annual" ? "Annual" : "Monthly",
    period: cadence === "annual" ? "year" : "month",
    amounts,
    formatted: amounts.map((v) => formatZar(v)),
    lowestAmount,
    deltasFromLowest,
    isLowest,
    allEqual,
  };

  const candidates: Array<{
    key: string;
    label: string;
    present: boolean;
    values: string[];
    numeric?: boolean;
    isSource?: boolean;
  }> = [
    {
      key: "tier",
      label: "Plan tier",
      present: plans.some((p) => Boolean(p.tier)),
      values: plans.map((p) => (p.tier ? (TIER_LABEL[p.tier] ?? p.tier) : "Not listed")),
    },
    {
      key: "excessZar",
      label: "Excess per claim",
      present: plans.some((p) => p.excessZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.excessZar)),
      numeric: true,
    },
    {
      key: "gpCopayZar",
      label: "GP co-payment",
      present: plans.some((p) => p.gpCopayZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.gpCopayZar)),
      numeric: true,
    },
    {
      key: "specialistCopayZar",
      label: "Specialist co-payment",
      present: plans.some((p) => p.specialistCopayZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.specialistCopayZar)),
      numeric: true,
    },
    {
      key: "admissionCopayZar",
      label: "Hospital admission co-payment",
      present: plans.some((p) => p.admissionCopayZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.admissionCopayZar)),
      numeric: true,
    },
    {
      key: "lateJoinerPenaltyZar",
      label: "Late-joiner penalty / month",
      present: plans.some(
        (p) => typeof p.lateJoinerPenaltyZar === "number" && p.lateJoinerPenaltyZar > 0,
      ),
      values: plans.map((p) =>
        typeof p.lateJoinerPenaltyZar === "number" && p.lateJoinerPenaltyZar > 0
          ? formatZar(p.lateJoinerPenaltyZar)
          : "None listed",
      ),
      numeric: true,
    },
    {
      key: "annualZar",
      label: "Estimated year total",
      present: plans.some((p) => p.annualZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.annualZar)),
      numeric: true,
    },
    {
      key: "annualPremiumZar",
      label: "Annual premium",
      present: plans.some((p) => p.annualPremiumZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.annualPremiumZar)),
      numeric: true,
    },
    {
      key: "gpCoverPct",
      label: "GP cover",
      present: plans.some((p) => p.gpCoverPct !== undefined),
      values: plans.map((p) => pctOrDash(p.gpCoverPct)),
      numeric: true,
    },
    {
      key: "specialistCoverPct",
      label: "Specialist cover",
      present: plans.some((p) => p.specialistCoverPct !== undefined),
      values: plans.map((p) => pctOrDash(p.specialistCoverPct)),
      numeric: true,
    },
    {
      key: "dayClinicCoverPct",
      label: "Day clinic cover",
      present: plans.some((p) => p.dayClinicCoverPct !== undefined),
      values: plans.map((p) => pctOrDash(p.dayClinicCoverPct)),
      numeric: true,
    },
    {
      key: "admissionCoverPct",
      label: "Hospital cover",
      present: plans.some((p) => p.admissionCoverPct !== undefined),
      values: plans.map((p) => pctOrDash(p.admissionCoverPct)),
      numeric: true,
    },
    {
      key: "chronicMedsCoverPct",
      label: "Chronic meds cover",
      present: plans.some((p) => p.chronicMedsCoverPct !== undefined),
      values: plans.map((p) => pctOrDash(p.chronicMedsCoverPct)),
      numeric: true,
    },
    {
      key: "dayToDayNote",
      label: "Day-to-day cover",
      present: plans.some((p) => Boolean(p.dayToDayNote)),
      values: plans.map((p) => textOrDash(p.dayToDayNote)),
    },
    {
      key: "waitingPeriodNote",
      label: "Waiting periods",
      present: plans.some((p) => Boolean(p.waitingPeriodNote)),
      values: plans.map((p) => textOrDash(p.waitingPeriodNote)),
    },
    {
      key: "annualRatePct",
      label: "Interest rate / year",
      present: plans.some((p) => p.annualRatePct !== undefined),
      values: plans.map((p) => pctOrDash(p.annualRatePct)),
      numeric: true,
    },
    {
      key: "monthlyInstalmentZar",
      label: "Instalment before fees",
      present: plans.some((p) => p.monthlyInstalmentZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.monthlyInstalmentZar)),
      numeric: true,
    },
    {
      key: "monthlyServiceFeeZar",
      label: "Service fee / month",
      present: plans.some((p) => p.monthlyServiceFeeZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.monthlyServiceFeeZar)),
      numeric: true,
    },
    {
      key: "monthlyCreditLifeZar",
      label: "Credit life / month",
      present: plans.some((p) => p.monthlyCreditLifeZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.monthlyCreditLifeZar)),
      numeric: true,
    },
    {
      key: "initiationFeeZar",
      label: "Initiation fee once-off",
      present: plans.some((p) => p.initiationFeeZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.initiationFeeZar)),
      numeric: true,
    },
    {
      key: "monthlyFeeZar",
      label: "Account fee / month",
      present: plans.some((p) => p.monthlyFeeZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.monthlyFeeZar)),
      numeric: true,
    },
    {
      key: "minLimitZar",
      label: "Lowest limit",
      present: plans.some((p) => p.minLimitZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.minLimitZar)),
      numeric: true,
    },
    {
      key: "maxLimitZar",
      label: "Highest limit",
      present: plans.some((p) => p.maxLimitZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.maxLimitZar)),
      numeric: true,
    },
    {
      key: "monthsToSettle",
      label: "Months to settle",
      present: plans.some((p) => p.monthsToSettle !== undefined),
      values: plans.map((p) =>
        typeof p.monthsToSettle === "number" ? String(p.monthsToSettle) : "Not listed",
      ),
      numeric: true,
    },
    {
      key: "totalCostZar",
      label: "Cost of credit",
      present: plans.some((p) => p.totalCostZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.totalCostZar)),
      numeric: true,
    },
    {
      key: "totalRepayableZar",
      label: "Total repayable",
      present: plans.some((p) => p.totalRepayableZar !== undefined),
      values: plans.map((p) => moneyOrDash(p.totalRepayableZar)),
      numeric: true,
    },
    {
      key: "source",
      label: "Rate source",
      present: plans.length > 0,
      values: plans.map((p) => sourceLabel(p.productId)),
      isSource: true,
    },
  ];

  const available = candidates
    .filter((row) => row.present)
    .map(({ key, label, values, numeric, isSource }) => ({
      key,
      label,
      values,
      ...(numeric ? { numeric } : {}),
      ...(isSource ? { isSource } : {}),
    }));

  const rows = diffOnly
    ? available.filter((row) => row.isSource || new Set(row.values).size > 1)
    : available;

  return {
    cadence,
    comparableAnnual,
    catches: plans.map(
      (p) =>
        p.finePrintCatch.trim() ||
        "Conditions are not listed here. Check the full terms with the provider before deciding.",
    ),
    priceRow,
    rows,
    hiddenIdenticalCount: available.length - rows.length,
  };
}

/** Catch-first plain text summary for sharing up to four contrasted plans. */
export function comparePlansShareText(
  plans: readonly DeckCardRow[],
  cadence: "monthly" | "annual",
): string {
  const matrix = buildComparisonMatrix(plans, cadence, false);
  const lines = [`QuoteDesk · Side-by-side comparison (${plans.length} plans)`];
  plans.forEach((plan, index) => {
    const delta = matrix.priceRow.deltasFromLowest[index];
    const tag = matrix.priceRow.isLowest[index] ? " (lowest here)" : delta ? ` (${delta})` : "";
    lines.push(
      "",
      `${plan.provider} ${plan.name}`,
      `The catch: ${matrix.catches[index]}`,
      `${matrix.priceRow.formatted[index]} / ${matrix.priceRow.period}${tag}`,
      `Source: ${sourceLabel(plan.productId)}`,
    );
  });
  lines.push("", "Indicative amounts only. Final terms sit with the provider.");
  return lines.join("\n");
}
