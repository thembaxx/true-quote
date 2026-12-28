import { CREDIT_CARD_OFFERS } from "@/lib/data/credit-cards";
import { CREDIT_OFFERS } from "@/lib/data/credit-offers";
import { currentHomeLoans } from "@/lib/data/home-loans";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { rateCardFreshness } from "@/lib/data/rate-card";
import { formatRateDate } from "@/lib/rate-facts";

/**
 * What the desk actually prices, counted from the datasets themselves. The
 * entry screen states this scope so a sorted list of five plans is never
 * read as the whole market — the same honesty the result cards carry
 * ("Showing 5 of 5 … in this dataset"), said before the first question.
 */
export const DATASET_SCOPE: ReadonlyArray<{ label: string; count: number }> = [
  { label: "medical plans", count: MEDICAL_PLANS.length },
  {
    label: "phone tariffs",
    count: INSURANCE_PLANS.filter((plan) => plan.product === "phone").length,
  },
  { label: "personal loans", count: CREDIT_OFFERS.length },
  { label: "credit cards", count: CREDIT_CARD_OFFERS.length },
  { label: "home loans", count: currentHomeLoans().length },
];

/** "5 medical plans · 4 car policies · …" for the entry screen. */
export function datasetScopeLine(): string {
  return DATASET_SCOPE.map(({ label, count }) => `${count} ${label}`).join(" · ");
}

/**
 * The freshness line beside the scope line: when the tables were last dated
 * and reviewed, or that a stale table is paused instead of hidden.
 */
export function datasetFreshnessLine(now: Date = new Date()): string {
  const medical = MEDICAL_PLANS[0];
  const insurance = INSURANCE_PLANS[0];
  const credit = CREDIT_OFFERS[0];
  const first = [medical, insurance, credit, ...currentHomeLoans(now)].find(
    (meta) => meta && rateCardFreshness(meta, now).status === "stale",
  );
  if (first) {
    return "A rate table is past its review date and is paused until it is checked.";
  }
  const parts: string[] = [];
  if (medical)
    parts.push(`Medical scheme cards effective ${formatRateDate(medical.effectiveFrom)}`);
  if (insurance && credit) {
    parts.push(`phone insurance schedule checked ${formatRateDate(insurance.effectiveFrom)}`);
  }
  return parts.join(" · ") + ".";
}
