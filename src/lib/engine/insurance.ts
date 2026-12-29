import { insuranceSearchSchema } from "@/lib/inputs";
import {
  INSURANCE_PLANS,
  type InsurancePlan,
  type InsuranceProduct,
} from "@/lib/data/insurance-plans";
import { matchesProvider, toCents, toZar } from "./money";

import { publishedRateCardIsCurrent } from "@/lib/data/rate-card";

/** Premium-only comparison for level payments. No claim terms are implied. */
export function premiumCost(premiumCents: number, annualBilling: boolean) {
  if (!Number.isSafeInteger(premiumCents) || premiumCents <= 0)
    throw Error("Check the premium and excess.");
  const annual = annualBilling ? premiumCents : premiumCents * 12;
  if (!Number.isSafeInteger(annual)) throw Error("Check the policy amounts.");
  return { monthly: Math.round(annual / 12), annual };
}

/** Cash flows for a confirmed policy. Annual billing retains its exact cents. */
export function policyCost(premiumCents: number, annualBilling: boolean, excessCents: number) {
  if (!Number.isSafeInteger(excessCents) || excessCents < 0)
    throw Error("Check the premium and excess.");
  const { monthly, annual } = premiumCost(premiumCents, annualBilling);
  if (!Number.isSafeInteger(annual + excessCents)) throw Error("Check the policy amounts.");
  return { monthly, annual, withClaim: annual + excessCents };
}

/** No interpolation, age loading or fallback premium outside a published band. */
export function insuranceMonthlyCents(plan: InsurancePlan, value: number): number | null {
  if (!plan || !Number.isSafeInteger(value) || value <= 0 || !publishedRateCardIsCurrent(plan))
    return null;
  const band = plan.bands.find(([low, high]) => value >= low && value <= high);
  return band ? toCents(band[2]) : null;
}

export function claimExcessCents(plan: InsurancePlan, value: number, count: number): number | null {
  if (
    !Number.isInteger(count) ||
    count < 0 ||
    count > 3 ||
    insuranceMonthlyCents(plan, value) === null
  )
    return null;
  if (plan.excess.kind === "fixed") return count * toCents(plan.excess.zar);
  if (count > plan.excess.byClaim.length) return null;
  return plan.excess.byClaim
    .slice(0, count)
    .reduce((sum, pct) => sum + Math.round((toCents(value) * pct) / 100), 0);
}

export interface InsuranceQuote {
  planId: string;
  provider: string;
  plan: string;
  product: InsuranceProduct;
  monthlyPremiumZar: number;
  /** Twelve monthly premiums implied by the monthly figure; no claims gap is modelled. */
  annualPremiumZar: number;
  excessZar: number;
  /** Absent when no budget was given: there is nothing to be within. */
  withinBudget?: boolean;
  highlight: string;
  finePrintCatch: string;
  /** Published schedule used for the calculation. */
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string | null;
}

export function searchInsurance(input: {
  product: InsuranceProduct;
  sumInsuredZar: number;
  /** Accepted for existing callers, never used to invent an age surcharge. */
  ageYears?: number;
  maxMonthlyBudgetZar?: number;
  providers?: string[];
  limit?: number;
}): { quotes: InsuranceQuote[]; caveats: string[] } {
  const parsed = insuranceSearchSchema.safeParse(input);
  const unavailable = "Check my " + (input?.product ?? "") + " insurance quote";
  if (!parsed.success)
    return {
      quotes: [],
      caveats: ["Check the cover amount and filters, or use your policy schedule."],
    };
  input = parsed.data;
  const quotes: InsuranceQuote[] = [];
  for (const p of INSURANCE_PLANS) {
    if (p.product !== input.product || !matchesProvider(p.provider, input.providers)) continue;
    const premium = insuranceMonthlyCents(p, input.sumInsuredZar);
    const excess = claimExcessCents(p, input.sumInsuredZar, 1);
    if (premium === null || excess === null) continue;
    const { monthly, annual } = policyCost(premium, false, excess);
    quotes.push({
      planId: p.id,
      provider: p.provider,
      plan: p.plan,
      product: p.product,
      monthlyPremiumZar: toZar(monthly),
      annualPremiumZar: toZar(annual),
      excessZar: toZar(excess),
      ...(input.maxMonthlyBudgetZar === undefined
        ? {}
        : { withinBudget: monthly <= toCents(input.maxMonthlyBudgetZar) }),
      highlight: p.highlight,
      finePrintCatch: p.finePrintCatch,
      effectiveFrom: p.effectiveFrom,
      rateCardVersion: p.rateCardVersion,
      sourceUrl: p.sourceUrl,
    });
  }
  quotes.sort((a, b) => a.monthlyPremiumZar - b.monthlyPremiumZar);
  return {
    quotes: quotes.slice(0, input.limit),
    caveats: quotes.length
      ? [
          "Use the original purchase price. Cover begins after the first premium. Figures assume twelve unchanged payments and damage claims after day 90.",
          "The excess shown is for the first damage claim. Confirm eligibility and any early penalty with the insurer.",
        ]
      : [
          input.product === "phone"
            ? "No matching published phone tariff. Ackermans requires an account and a new in-store purchase up to R8 000 in whole rand."
            : "A personalised insurer quote is required. Age and the cover amount cannot establish a premium or excess.",
          "Ask for “" + unavailable + "” to compare actual policy terms on this device.",
        ],
  };
}
