import {
  INSURANCE_PLANS,
  type InsurancePlan,
  type InsuranceProduct,
} from "@/lib/data/insurance-plans";
import { matchesProvider, toCents, toZar } from "./money";

const MONTHS_PER_YEAR = 12;

/** Indicative monthly premium for one plan, in cents. */
export function insuranceMonthlyCents(
  plan: InsurancePlan,
  sumInsuredZar: number,
  ageYears: number,
): number {
  // The rate card is an annual rate per R1 000 of cover, so it is converted once here and
  // the minimum premium and age surcharge are applied on the monthly figure. A non-finite
  // sum insured (direct calls only; schemas bound it) prices at no cover, not NaN.
  if (!plan) return 0;
  const coverCents = Number.isFinite(sumInsuredZar) ? toCents(sumInsuredZar) : 0;
  const annualPremiumCents =
    (coverCents * (Number.isFinite(plan.ratePerMille) ? plan.ratePerMille : 0)) / 1000;
  const baseCents = Math.max(toCents(plan.minMonthlyZar), annualPremiumCents / MONTHS_PER_YEAR);
  const surcharge =
    Number.isFinite(ageYears) && ageYears > 60 ? 1 + plan.over60SurchargePct / 100 : 1;
  return Math.round(baseCents * surcharge);
}

export function insuranceMonthly(
  plan: InsurancePlan,
  sumInsuredZar: number,
  ageYears: number,
): number {
  return toZar(insuranceMonthlyCents(plan, sumInsuredZar, ageYears));
}

/** Annual premium implied by the monthly figure. */
export function insuranceAnnual(
  plan: InsurancePlan,
  sumInsuredZar: number,
  ageYears: number,
): number {
  return toZar(insuranceMonthlyCents(plan, sumInsuredZar, ageYears) * MONTHS_PER_YEAR);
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
  /** Dataset vintage behind the rate; indicative rows cite no publisher document. */
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string | null;
}

export function searchInsurance(input: {
  product: InsuranceProduct;
  sumInsuredZar: number;
  /** Optional only where age cannot move the price (phone rows carry no age surcharge). */
  ageYears?: number;
  maxMonthlyBudgetZar?: number;
  providers?: string[];
  limit?: number;
}): { quotes: InsuranceQuote[]; caveats: string[] } {
  input = (input ?? {}) as typeof input;
  if (!Number.isFinite(input.sumInsuredZar)) input.sumInsuredZar = 0;
  // No invented age: the schema requires age for every product except phone
  // (whose rows carry no age surcharge, so the under-61 band applies). A
  // missing age here can therefore only be phone cover or a direct call.
  const ageYears = input.ageYears ?? 0;
  const quotes = INSURANCE_PLANS.filter((p) => p.product === input.product)
    .map((p) => {
      const monthlyPremiumZar = insuranceMonthly(p, input.sumInsuredZar, ageYears);
      return {
        planId: p.id,
        provider: p.provider,
        plan: p.plan,
        product: p.product,
        monthlyPremiumZar,
        annualPremiumZar: insuranceAnnual(p, input.sumInsuredZar, ageYears),
        excessZar: p.excessZar,
        ...(input.maxMonthlyBudgetZar === undefined
          ? {}
          : { withinBudget: monthlyPremiumZar <= input.maxMonthlyBudgetZar }),
        highlight: p.highlight,
        finePrintCatch: p.finePrintCatch,
        effectiveFrom: p.effectiveFrom,
        rateCardVersion: p.rateCardVersion,
        sourceUrl: p.sourceUrl,
      };
    })
    .sort((a, b) => a.monthlyPremiumZar - b.monthlyPremiumZar)
    .filter((quote) => matchesProvider(quote.provider, input.providers))
    .slice(
      0,
      Number.isFinite(input.limit) && (input.limit as number) >= 0
        ? (input.limit as number)
        : undefined,
    );

  return {
    quotes,
    caveats: [
      "Indicative premiums only. Final quotes require a full risk assessment by the insurer.",
      "Sum insured should match replacement or rebuild value to avoid underinsurance penalties.",
      "This price uses the sum insured and age only, so an assessed quote that also weighs the driver, suburb and claims history can differ materially.",
      ...(input.ageYears === undefined
        ? [
            "Age was not collected for this quote, so it is priced in the under-61 band with no over-60 surcharge. Phone premiums in this dataset do not depend on age.",
          ]
        : []),
      `Showing ${quotes.length} of ${INSURANCE_PLANS.filter((p) => p.product === input.product).length} ${input.product} plans in this dataset.`,
    ],
  };
}
