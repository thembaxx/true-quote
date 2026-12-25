import { compareGp, MAX_GP_VISITS } from "@/lib/engine/explore";
import { creditOption, type CreditOptionResult } from "@/lib/engine/credit";
import { homeLoanOption, type HomeLoanOptionResult } from "@/lib/engine/home-loan";
import { insuranceAnnual, insuranceMonthly } from "@/lib/engine/insurance";
import { medicalYear, type MedicalYearCost } from "@/lib/engine/medical";
import {
  MAX_SCHEDULE_MONTHS,
  amortizedPaymentCents,
  scheduleTotalCents,
  toCents,
  toZar,
} from "@/lib/engine/money";
import { CREDIT_OFFERS } from "@/lib/data/credit-offers";
import { HOME_LOAN_OFFERS } from "@/lib/data/home-loans";
import { INSURANCE_PLANS } from "@/lib/data/insurance-plans";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";

type Premium = { productId: string; monthlyZar: number; category: string };

/**
 * Constrained "micro-tool" runtime: directives name an allowlisted engine
 * function plus bounded inputs, and every figure is computed through QuoteDesk's
 * typed rate-table engines. The model never supplies a calculated number or
 * executes arbitrary JavaScript.
 */
export type MicroToolId =
  | "gp-compare"
  | "loan-explorer"
  | "bond-rate-shock"
  | "excess-tradeoff"
  | "medical-breakeven";

export interface GpCompareInput {
  planA: string;
  planB: string;
  visits: number;
}

export interface GpCompareResult {
  first: number;
  second: number;
  switchAt: number | null;
  tie: number | null;
  initiallyHigher: string | null;
  identical: boolean;
}

export interface LoanExplorerInput {
  offerId: string;
  principalZar: number;
  termMonths: number;
  monthlyBudgetZar?: number;
}

export interface LoanExplorerResult extends CreditOptionResult {
  budgetGapZar?: number;
  withinBudget?: boolean;
}

export interface BondRateShockInput {
  offerId: string;
  principalZar: number;
  termMonths: number;
  rateDeltaPct: number;
}

export interface BondRateShockResult extends HomeLoanOptionResult {
  rateDeltaPct: number;
  shockedRatePct: number;
  shockedMonthlyTotalZar: number;
  shockedTotalCostZar: number;
  monthlyDeltaZar: number;
  totalCostDeltaZar: number;
}

export interface ExcessTradeoffInput {
  planA: string;
  planB?: string;
  sumInsuredZar: number;
  ageYears?: number;
}

export interface ExcessTradeoffRow {
  planId: string;
  provider: string;
  plan: string;
  product: string;
  monthlyPremiumZar: number;
  annualPremiumZar: number;
  excessZar: number;
  finePrintCatch: string;
  excessToAnnualPct: number;
}

export interface ExcessTradeoffResult {
  rows: ExcessTradeoffRow[];
  monthlyDiffZar: number | null;
  excessDiffZar: number | null;
}

export interface MedicalBreakevenInput {
  planA: string;
  planB: string;
  adults?: number;
  children?: number;
  gpVisitsPerYear: number;
  specialistVisitsPerYear?: number;
  admissionsPerYear?: number;
}

export interface MedicalBreakevenResult {
  first: MedicalYearCost;
  second: MedicalYearCost;
  cheaperId: string | null;
  annualDiffZar: number;
  switchAtGpVisits: number | null;
}

export const MICRO_TOOL_LABELS: Record<MicroToolId, string> = {
  "gp-compare": "GP visit cost explorer",
  "loan-explorer": "Loan repayment explorer",
  "bond-rate-shock": "Bond rate-shock explorer",
  "excess-tradeoff": "Excess trade-off explorer",
  "medical-breakeven": "Medical year break-even",
};

export function runMicroTool(id: MicroToolId, input: GpCompareInput): GpCompareResult | null {
  if (id !== "gp-compare") return null;
  if (!Number.isInteger(input.visits) || input.visits < 0 || input.visits > MAX_GP_VISITS) {
    return null;
  }
  const planA = MEDICAL_PLANS.find((p) => p.id === input.planA);
  const planB = MEDICAL_PLANS.find((p) => p.id === input.planB);
  if (!planA || !planB) return null;
  const a: Premium = {
    productId: input.planA,
    monthlyZar: planA.principalMonthlyZar,
    category: "medical",
  };
  const b: Premium = {
    productId: input.planB,
    monthlyZar: planB.principalMonthlyZar,
    category: "medical",
  };
  const result = compareGp(a, b, input.visits);
  if (!result) return null;
  return {
    first: result.first,
    second: result.second,
    switchAt: result.switchAt,
    tie: result.tie,
    initiallyHigher: result.initiallyHigher,
    identical: result.identical,
  };
}

/** Price one real credit offer at an adjusted principal and term. */
export function runLoanExplorer(input: LoanExplorerInput): LoanExplorerResult | null {
  const offer = CREDIT_OFFERS.find((o) => o.id === input.offerId);
  if (!offer) return null;
  if (!Number.isFinite(input.principalZar) || !Number.isFinite(input.termMonths)) return null;
  const principal = Math.min(
    offer.maxPrincipalZar,
    Math.max(offer.minPrincipalZar, Math.round(input.principalZar)),
  );
  const term = Math.min(
    Math.min(offer.maxTermMonths, MAX_SCHEDULE_MONTHS),
    Math.max(1, Math.round(input.termMonths)),
  );
  const priced = creditOption(offer, principal, term);
  if (!priced || priced.monthlyTotalZar <= 0) return null;
  const hasBudget =
    input.monthlyBudgetZar !== undefined &&
    Number.isFinite(input.monthlyBudgetZar) &&
    input.monthlyBudgetZar > 0;
  return {
    ...priced,
    ...(hasBudget
      ? {
          budgetGapZar: toZar(
            toCents(input.monthlyBudgetZar as number) - toCents(priced.monthlyTotalZar),
          ),
          withinBudget: priced.monthlyTotalZar <= (input.monthlyBudgetZar as number),
        }
      : {}),
  };
}

/** Price a real home loan offer plus an adjusted prime/rate shock (0 to +5 percentage points). */
export function runBondRateShock(input: BondRateShockInput): BondRateShockResult | null {
  const offer = HOME_LOAN_OFFERS.find((o) => o.id === input.offerId);
  if (!offer) return null;
  if (
    !Number.isFinite(input.principalZar) ||
    !Number.isFinite(input.termMonths) ||
    !Number.isFinite(input.rateDeltaPct)
  ) {
    return null;
  }
  const principal = Math.min(
    offer.maxPrincipalZar,
    Math.max(offer.minPrincipalZar, Math.round(input.principalZar)),
  );
  const term = Math.min(
    Math.min(offer.maxTermMonths, MAX_SCHEDULE_MONTHS),
    Math.max(offer.minTermMonths, Math.round(input.termMonths)),
  );
  const delta = Math.min(5, Math.max(-2, Math.round(input.rateDeltaPct * 4) / 4));
  const base = homeLoanOption(offer, principal, term);
  if (!base || base.monthlyTotalZar <= 0) return null;

  const shockedRatePct = Math.max(0.25, Math.round((offer.annualRatePct + delta) * 100) / 100);
  const principalCents = toCents(principal);
  const feeCents = toCents(offer.monthlyFeeZar);
  const shockedInstalmentCents = amortizedPaymentCents(principalCents, shockedRatePct, term);
  const shockedMonthlyTotalCents = shockedInstalmentCents + feeCents;
  const shockedTotalRepayableCents = scheduleTotalCents(
    principalCents,
    shockedRatePct,
    shockedMonthlyTotalCents,
    term,
    feeCents,
  );
  const shockedMonthlyTotalZar = toZar(shockedMonthlyTotalCents);
  const shockedTotalCostZar = toZar(shockedTotalRepayableCents - principalCents);

  return {
    ...base,
    rateDeltaPct: delta,
    shockedRatePct,
    shockedMonthlyTotalZar,
    shockedTotalCostZar,
    monthlyDeltaZar: toZar(toCents(shockedMonthlyTotalZar) - toCents(base.monthlyTotalZar)),
    totalCostDeltaZar: toZar(toCents(shockedTotalCostZar) - toCents(base.totalCostZar)),
  };
}

/** Compare indicative premium vs fixed per-claim excess on real insurance plans. */
export function runExcessTradeoff(input: ExcessTradeoffInput): ExcessTradeoffResult | null {
  const firstPlan = INSURANCE_PLANS.find((p) => p.id === input.planA);
  if (!firstPlan || !Number.isFinite(input.sumInsuredZar) || input.sumInsuredZar <= 0) {
    return null;
  }
  const secondPlan = input.planB
    ? INSURANCE_PLANS.find((p) => p.id === input.planB && p.product === firstPlan.product)
    : undefined;
  const ageYears =
    input.ageYears !== undefined && Number.isFinite(input.ageYears)
      ? Math.max(18, Math.min(90, Math.round(input.ageYears)))
      : 35;
  const safeSum = Math.min(20_000_000, Math.max(1_000, Math.round(input.sumInsuredZar)));
  const buildRow = (plan: typeof firstPlan): ExcessTradeoffRow => {
    const monthlyPremiumZar = insuranceMonthly(plan, safeSum, ageYears);
    const annualPremiumZar = insuranceAnnual(plan, safeSum, ageYears);
    const excessToAnnualPct =
      annualPremiumZar > 0 ? Math.round((plan.excessZar / annualPremiumZar) * 100) : 0;
    return {
      planId: plan.id,
      provider: plan.provider,
      plan: plan.plan,
      product: plan.product,
      monthlyPremiumZar,
      annualPremiumZar,
      excessZar: plan.excessZar,
      finePrintCatch: plan.finePrintCatch,
      excessToAnnualPct,
    };
  };
  const rows =
    secondPlan && secondPlan.id !== firstPlan.id
      ? [buildRow(firstPlan), buildRow(secondPlan)]
      : [buildRow(firstPlan)];
  return {
    rows,
    monthlyDiffZar:
      rows.length === 2
        ? toZar(toCents(rows[1].monthlyPremiumZar) - toCents(rows[0].monthlyPremiumZar))
        : null,
    excessDiffZar:
      rows.length === 2 ? toZar(toCents(rows[1].excessZar) - toCents(rows[0].excessZar)) : null,
  };
}

/** Compare twelve-month medical costs (premium + expected care) across GP/specialist/admission counts. */
export function runMedicalBreakeven(input: MedicalBreakevenInput): MedicalBreakevenResult | null {
  const planA = MEDICAL_PLANS.find((p) => p.id === input.planA);
  const planB = MEDICAL_PLANS.find((p) => p.id === input.planB);
  if (!planA || !planB || planA.id === planB.id) return null;
  const adults = Math.max(1, Math.min(6, Math.round(input.adults ?? 1)));
  const children = Math.max(0, Math.min(6, Math.round(input.children ?? 0)));
  const gpVisitsPerYear = Math.max(0, Math.min(MAX_GP_VISITS, Math.round(input.gpVisitsPerYear)));
  const specialistVisitsPerYear = Math.max(
    0,
    Math.min(12, Math.round(input.specialistVisitsPerYear ?? 0)),
  );
  const admissionsPerYear = Math.max(0, Math.min(4, Math.round(input.admissionsPerYear ?? 0)));

  const mix = {
    gpVisitsPerYear,
    specialistVisitsPerYear,
    chronicMonthlyZar: 0,
    admissionsPerYear,
  };
  const first = medicalYear(planA, children, adults, mix);
  const second = medicalYear(planB, children, adults, mix);
  const annualDiffZar = Math.abs(
    toZar(toCents(first.annualTotalZar) - toCents(second.annualTotalZar)),
  );
  const cheaperId =
    first.annualTotalZar < second.annualTotalZar
      ? first.planId
      : second.annualTotalZar < first.annualTotalZar
        ? second.planId
        : null;

  let switchAtGpVisits: number | null = null;
  const initialSign = Math.sign(
    medicalYear(planA, children, adults, { ...mix, gpVisitsPerYear: 0 }).annualTotalZar -
      medicalYear(planB, children, adults, { ...mix, gpVisitsPerYear: 0 }).annualTotalZar,
  );
  if (initialSign !== 0) {
    for (let v = 1; v <= MAX_GP_VISITS; v++) {
      const sign = Math.sign(
        medicalYear(planA, children, adults, { ...mix, gpVisitsPerYear: v }).annualTotalZar -
          medicalYear(planB, children, adults, { ...mix, gpVisitsPerYear: v }).annualTotalZar,
      );
      if (sign === -initialSign) {
        switchAtGpVisits = v;
        break;
      }
    }
  }

  return { first, second, cheaperId, annualDiffZar, switchAtGpVisits };
}

export { MAX_GP_VISITS };
