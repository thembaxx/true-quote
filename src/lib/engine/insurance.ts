import { INSURANCE_PLANS, type InsurancePlan, type InsuranceProduct } from "@/lib/data/insurance-plans";
import { round2 } from "./money";

export function insuranceMonthly(plan: InsurancePlan, sumInsuredZar: number, ageYears: number): number {
  const annualPremium = (sumInsuredZar * plan.ratePerMille) / 1000;
  const base = Math.max(plan.minMonthlyZar, annualPremium / 12);
  const surcharge = ageYears > 60 ? 1 + plan.over60SurchargePct / 100 : 1;
  return round2(base * surcharge);
}

/** Annual premium implied by the monthly figure. */
export function insuranceAnnual(plan: InsurancePlan, sumInsuredZar: number, ageYears: number): number {
  return round2(insuranceMonthly(plan, sumInsuredZar, ageYears) * 12);
}

export interface InsuranceQuote {
  planId: string;
  provider: string;
  plan: string;
  product: InsuranceProduct;
  monthlyPremiumZar: number;
  excessZar: number;
  withinBudget: boolean;
  highlight: string;
  finePrintCatch: string;
}

export function searchInsurance(input: {
  product: InsuranceProduct;
  sumInsuredZar: number;
  ageYears: number;
  maxMonthlyBudgetZar?: number;
}): { quotes: InsuranceQuote[]; caveats: string[] } {
  const quotes = INSURANCE_PLANS.filter((p) => p.product === input.product)
    .map((p) => {
      const monthlyPremiumZar = insuranceMonthly(p, input.sumInsuredZar, input.ageYears);
      return {
        planId: p.id,
        provider: p.provider,
        plan: p.plan,
        product: p.product,
        monthlyPremiumZar,
        excessZar: p.excessZar,
        withinBudget: input.maxMonthlyBudgetZar === undefined || monthlyPremiumZar <= input.maxMonthlyBudgetZar,
        highlight: p.highlight,
        finePrintCatch: p.finePrintCatch,
      };
    })
    .sort((a, b) => a.monthlyPremiumZar - b.monthlyPremiumZar);

  return {
    quotes,
    caveats: [
      "Indicative premiums only. Final quotes require a full risk assessment by the insurer.",
      "Sum insured should match replacement or rebuild value to avoid underinsurance penalties.",
    ],
  };
}
