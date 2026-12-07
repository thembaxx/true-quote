import {
  MEDICAL_PLANS,
  SCENARIOS,
  type CoverPct,
  type MedicalPlan,
  type MedicalScenario,
} from "@/lib/data/medical-schemes";
import { formatZar, pctOfCents, round2, toCents, toZar } from "./money";

/** The people a medical premium covers. Under community rating only the counts matter. */
export interface MedicalHousehold {
  children: number;
  /** Total adults on the policy, including the main member. */
  adults?: number;
  /** Ages of the child dependants, one per child. A dependant at or over the scheme's child age pays the adult rate. */
  childAges?: number[];
}

/**
 * One household's monthly premium in cents at the scheme's published community
 * rates: the principal member, each adult dependant, each child dependant.
 *
 * No age loading is applied. The Medical Schemes Act 131 of 1998, s29(1)(n),
 * allows contributions to differ only by income and number of dependants, so
 * ageing a member never changes the rate. A dependant's age only decides which
 * published category they fall in: a "child" over the scheme's child age is an
 * adult dependant, and a scheme charges for a bounded number of children.
 */
export function householdPremiumCents(plan: MedicalPlan, household: MedicalHousehold): number {
  const adults = Math.max(1, household.adults ?? 1);
  const children = Math.max(0, household.children);
  const childAgeLimit = plan.childRateBelowAge;

  let adultDependants = adults - 1;
  let childDependants = 0;
  for (let index = 0; index < children; index += 1) {
    const age = household.childAges?.[index];
    if (childAgeLimit !== undefined && age !== undefined && age >= childAgeLimit) {
      adultDependants += 1;
    } else {
      childDependants += 1;
    }
  }

  // A scheme charges for a bounded number of children; the rest are covered free.
  const chargedChildren = Math.min(childDependants, plan.maxChargedChildren ?? childDependants);
  return (
    toCents(plan.principalMonthlyZar) +
    toCents(plan.adultDependantMonthlyZar) * adultDependants +
    toCents(plan.childMonthlyZar) * chargedChildren
  );
}

/** One adult premium plus every dependant, in cents. */
export function monthlyPremiumCents(plan: MedicalPlan, children: number, adults = 1): number {
  return householdPremiumCents(plan, { children, adults });
}

export function monthlyPremium(plan: MedicalPlan, children: number, adults = 1): number {
  return toZar(monthlyPremiumCents(plan, children, adults));
}

export interface MedicalOption {
  planId: string;
  scheme: string;
  plan: string;
  tier: MedicalPlan["tier"];
  monthlyPremiumZar: number;
  withinBudget: boolean;
  highlight: string;
  finePrintCatch: string;
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string;
}

export function searchMedical(input: MedicalHousehold & { maxMonthlyBudgetZar?: number }): {
  options: MedicalOption[];
  assumptions: string[];
} {
  const options = MEDICAL_PLANS.map((p) => {
    const monthlyPremiumZar = toZar(householdPremiumCents(p, input));
    return {
      planId: p.id,
      scheme: p.scheme,
      plan: p.plan,
      tier: p.tier,
      monthlyPremiumZar,
      withinBudget:
        input.maxMonthlyBudgetZar === undefined || monthlyPremiumZar <= input.maxMonthlyBudgetZar,
      highlight: p.highlight,
      finePrintCatch: p.finePrintCatch,
      effectiveFrom: p.effectiveFrom,
      rateCardVersion: p.rateCardVersion,
      sourceUrl: p.sourceUrl,
    };
  }).sort((a, b) => a.monthlyPremiumZar - b.monthlyPremiumZar);

  return {
    options,
    assumptions: [
      "Premiums are each scheme's published 2026 community rates: the principal member, each adult dependant and each child dependant. Contributions may not vary by age or health (Medical Schemes Act 131 of 1998, s29(1)(n)), so no age loading is applied.",
      "Each additional adult pays the adult-dependant rate and each child the child rate, up to a scheme's charged maximum; children beyond it are covered free. A dependant at or over the scheme's child age pays the adult rate. Student extensions, savings accounts, waiting periods and late-joiner penalties are not modelled.",
      "Actual premiums depend on the scheme's current rate card, network and underwriting.",
    ],
  };
}

const COVER_KEY: Record<MedicalScenario, keyof CoverPct> = {
  gp_visit: "gp",
  specialist: "specialist",
  day_surgery: "dayClinic",
  hospital_admission: "hospital",
  chronic_medication: "chronicMeds",
};

export function outOfPocket(plan: MedicalPlan, scenario: MedicalScenario) {
  const { typicalCostZar, label } = SCENARIOS[scenario];
  const pct = plan.cover[COVER_KEY[scenario]];
  const typicalCostCents = toCents(typicalCostZar);
  const medicalAidPaysCents = pctOfCents(typicalCostCents, pct);
  const outOfPocketCents = typicalCostCents - medicalAidPaysCents;
  return {
    planId: plan.id,
    plan: `${plan.scheme} ${plan.plan}`,
    scenario: label,
    typicalCostZar,
    medicalAidPaysZar: toZar(medicalAidPaysCents),
    outOfPocketZar: toZar(outOfPocketCents),
    outOfPocketSharePct: round2((outOfPocketCents / typicalCostCents) * 100),
    finePrintCatch: plan.finePrintCatch,
  };
}

/** How often a household meets each cost in a year, used for the annual gap figure. */
export interface EventMix {
  gpVisitsPerYear: number;
  specialistVisitsPerYear: number;
  /** What the household actually spends on chronic medication each month. */
  chronicMonthlyZar: number;
}

export const DEFAULT_EVENT_MIX: EventMix = {
  gpVisitsPerYear: 4,
  specialistVisitsPerYear: 2,
  chronicMonthlyZar: SCENARIOS.chronic_medication.typicalCostZar,
};

/** What the member pays for one event, the balance above the scheme rate, in cents. */
export function eventShareCents(
  plan: MedicalPlan,
  scenario: MedicalScenario,
  costZar?: number,
): number {
  const costCents = toCents(costZar ?? SCENARIOS[scenario].typicalCostZar);
  const pct = plan.cover[COVER_KEY[scenario]];
  return costCents - pctOfCents(costCents, pct);
}

/** What the member pays for one event, the balance above the scheme rate. */
export function eventShare(plan: MedicalPlan, scenario: MedicalScenario, costZar?: number): number {
  return toZar(eventShareCents(plan, scenario, costZar));
}

/** Expected out-of-pocket over a year for a mix of events, in cents. */
export function annualShortfallCents(plan: MedicalPlan, mix: EventMix = DEFAULT_EVENT_MIX): number {
  const gp = eventShareCents(plan, "gp_visit") * mix.gpVisitsPerYear;
  const specialist = eventShareCents(plan, "specialist") * mix.specialistVisitsPerYear;
  const chronic = eventShareCents(plan, "chronic_medication", mix.chronicMonthlyZar) * 12;
  return gp + specialist + chronic;
}

/** Expected out-of-pocket over a year for a mix of events. */
export function annualShortfall(plan: MedicalPlan, mix: EventMix = DEFAULT_EVENT_MIX): number {
  return toZar(annualShortfallCents(plan, mix));
}

/** One plan priced over twelve months, before the budget filter. */
export interface MedicalYearCost {
  planId: string;
  scheme: string;
  plan: string;
  tier: MedicalPlan["tier"];
  monthlyPremiumZar: number;
  annualPremiumZar: number;
  annualShortfallZar: number;
  annualTotalZar: number;
  highlight: string;
  finePrintCatch: string;
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string;
}

export interface MedicalYearOption extends MedicalYearCost {
  withinBudget: boolean;
}

/** Twelve months of premiums plus the expected out-of-pocket gap for the event mix. */
function medicalYearForHousehold(
  plan: MedicalPlan,
  household: MedicalHousehold,
  mix: EventMix,
): MedicalYearCost {
  const monthlyCents = householdPremiumCents(plan, household);
  const annualPremiumCents = monthlyCents * 12;
  const careGapCents = annualShortfallCents(plan, mix);
  return {
    planId: plan.id,
    scheme: plan.scheme,
    plan: plan.plan,
    tier: plan.tier,
    monthlyPremiumZar: toZar(monthlyCents),
    annualPremiumZar: toZar(annualPremiumCents),
    annualShortfallZar: toZar(careGapCents),
    annualTotalZar: toZar(annualPremiumCents + careGapCents),
    highlight: plan.highlight,
    finePrintCatch: plan.finePrintCatch,
    effectiveFrom: plan.effectiveFrom,
    rateCardVersion: plan.rateCardVersion,
    sourceUrl: plan.sourceUrl,
  };
}

/** Twelve months of premiums plus the expected out-of-pocket gap for the event mix. */
export function medicalYear(
  plan: MedicalPlan,
  children: number,
  adults = 1,
  mix: EventMix = DEFAULT_EVENT_MIX,
): MedicalYearCost {
  return medicalYearForHousehold(plan, { children, adults }, mix);
}

/** Every plan priced for a year of care, cheapest annual total first. */
export function searchMedicalYear(
  input: MedicalHousehold & {
    maxMonthlyBudgetZar?: number;
    gpVisitsPerYear?: number;
    specialistVisitsPerYear?: number;
    chronicMonthlyZar?: number;
  },
): { options: MedicalYearOption[]; mix: EventMix; assumptions: string[] } {
  const mix: EventMix = {
    gpVisitsPerYear: input.gpVisitsPerYear ?? DEFAULT_EVENT_MIX.gpVisitsPerYear,
    specialistVisitsPerYear:
      input.specialistVisitsPerYear ?? DEFAULT_EVENT_MIX.specialistVisitsPerYear,
    chronicMonthlyZar: input.chronicMonthlyZar ?? DEFAULT_EVENT_MIX.chronicMonthlyZar,
  };

  const options = MEDICAL_PLANS.map((plan) => {
    const cost = medicalYearForHousehold(plan, input, mix);
    return {
      ...cost,
      withinBudget:
        input.maxMonthlyBudgetZar === undefined ||
        cost.monthlyPremiumZar <= input.maxMonthlyBudgetZar,
    };
  }).sort((a, b) => a.annualTotalZar - b.annualTotalZar);

  return {
    options,
    mix,
    assumptions: [
      `Twelve months of premiums plus out-of-pocket for ${mix.gpVisitsPerYear} GP visits, ${mix.specialistVisitsPerYear} specialist visits and ${formatZar(mix.chronicMonthlyZar)} of chronic medication a month.`,
      "Premiums are each scheme's published 2026 community rates: principal, adult dependant and child. No age loading is applied; the Medical Schemes Act allows contributions to differ only by income and number of dependants.",
      "Each additional adult pays the adult-dependant rate and each child the child rate, up to a scheme's charged maximum. A dependant at or over the scheme's child age pays the adult rate. Student extensions, savings accounts and late-joiner penalties are not modelled.",
      "The out-of-pocket figure uses typical benchmark costs, not a quote for specific treatment.",
    ],
  };
}
