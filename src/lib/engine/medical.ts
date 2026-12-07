import {
  MEDICAL_PLANS,
  SCENARIOS,
  type CoverPct,
  type MedicalPlan,
  type MedicalScenario,
} from "@/lib/data/medical-schemes";
import { formatZar, pctOfCents, round2, toCents, toZar } from "./money";

/**
 * Assumption: premiums scale by age band. Real schemes price by age bracket.
 * These are documented assumptions, not values from the rate table.
 */
export function ageLoading(age: number): number {
  if (age < 35) return 0.85;
  if (age < 55) return 1;
  return 1.3;
}

/**
 * Assumption: a dependent child carries an age loading on the child rate:
 * 0-5 x0.8, 6-12 x1.0, 13-17 x1.2, 18-24 x1.5. A child with no age given
 * pays the base child rate.
 */
export function childAgeLoading(age: number): number {
  if (age < 6) return 0.8;
  if (age < 13) return 1;
  if (age < 18) return 1.2;
  return 1.5;
}

/** The people a medical premium covers. Counts are required; ages are optional. */
export interface MedicalHousehold {
  mainMemberAge: number;
  children: number;
  /** Total adults on the policy, including the main member. */
  adults?: number;
  /** Ages of the adults after the main member, one per additional adult. */
  additionalAdultAges?: number[];
  /** Ages of the child dependants, one per child. */
  childAges?: number[];
}

/**
 * One household's monthly premium in cents: each adult at the adult rate with
 * their own age loading, each child at the child rate with their own age loading.
 * An extra adult or child sent without an age pays the base rate for its kind.
 */
export function householdPremiumCents(plan: MedicalPlan, household: MedicalHousehold): number {
  const adultBaseCents = toCents(plan.adultMonthlyZar);
  const childBaseCents = toCents(plan.childMonthlyZar);

  const adults = household.adults ?? 1 + (household.additionalAdultAges?.length ?? 0);
  let total = Math.round(adultBaseCents * ageLoading(household.mainMemberAge));
  for (let index = 0; index < adults - 1; index += 1) {
    const age = household.additionalAdultAges?.[index];
    total += Math.round(adultBaseCents * (age === undefined ? 1 : ageLoading(age)));
  }

  for (let index = 0; index < household.children; index += 1) {
    const age = household.childAges?.[index];
    total += Math.round(childBaseCents * (age === undefined ? 1 : childAgeLoading(age)));
  }

  return total;
}

/** One adult premium after age loading, plus every child, in cents. */
export function monthlyPremiumCents(
  plan: MedicalPlan,
  mainMemberAge: number,
  children: number,
): number {
  return householdPremiumCents(plan, { mainMemberAge, children });
}

export function monthlyPremium(plan: MedicalPlan, mainMemberAge: number, children: number): number {
  return toZar(monthlyPremiumCents(plan, mainMemberAge, children));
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
    };
  }).sort((a, b) => a.monthlyPremiumZar - b.monthlyPremiumZar);

  return {
    options,
    assumptions: [
      `Premiums are indicative 2025 rates for a main member aged 35-54, with age loading applied: under 35 x0.85, 35-54 x1, 55+ x1.3.`,
      `Child dependant ages are loaded on the child rate: 0-5 x0.8, 6-12 x1.0, 13-17 x1.2, 18-24 x1.5. A child with no age given pays the base child rate.`,
      `Each additional adult pays the adult rate with their own age loading. An additional adult with no age given pays the base adult rate.`,
      `Actual premiums depend on the scheme's current rate card, network and underwriting.`,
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
  };
}

/** Twelve months of premiums plus the expected out-of-pocket gap for the event mix. */
export function medicalYear(
  plan: MedicalPlan,
  mainMemberAge: number,
  children: number,
  mix: EventMix = DEFAULT_EVENT_MIX,
): MedicalYearCost {
  return medicalYearForHousehold(plan, { mainMemberAge, children }, mix);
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
      "Premiums are indicative 2025 rates for a main member aged 35-54, with age loading applied: under 35 x0.85, 35-54 x1, 55+ x1.3.",
      "Child ages are loaded on the child rate: 0-5 x0.8, 6-12 x1.0, 13-17 x1.2, 18-24 x1.5. Each additional adult pays the adult rate with their own age loading.",
      "The out-of-pocket figure uses typical benchmark costs, not a quote for specific treatment.",
    ],
  };
}
