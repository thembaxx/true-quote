import {
  MEDICAL_PLANS,
  SCENARIOS,
  type CoverPct,
  type MedicalPlan,
  type MedicalScenario,
} from "@/lib/data/medical-schemes";
import { round2 } from "./money";

/** Assumption: premiums scale by age band. Real schemes price by age bracket. */
export function ageLoading(age: number): number {
  if (age < 35) return 0.85;
  if (age < 55) return 1;
  return 1.3;
}

export function monthlyPremium(plan: MedicalPlan, mainMemberAge: number, children: number): number {
  return round2(plan.adultMonthlyZar * ageLoading(mainMemberAge) + plan.childMonthlyZar * children);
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

export function searchMedical(input: {
  mainMemberAge: number;
  children: number;
  maxMonthlyBudgetZar?: number;
}): { options: MedicalOption[]; assumptions: string[] } {
  const options = MEDICAL_PLANS.map((p) => {
    const monthlyPremiumZar = monthlyPremium(p, input.mainMemberAge, input.children);
    return {
      planId: p.id,
      scheme: p.scheme,
      plan: p.plan,
      tier: p.tier,
      monthlyPremiumZar,
      withinBudget: input.maxMonthlyBudgetZar === undefined || monthlyPremiumZar <= input.maxMonthlyBudgetZar,
      highlight: p.highlight,
      finePrintCatch: p.finePrintCatch,
    };
  }).sort((a, b) => a.monthlyPremiumZar - b.monthlyPremiumZar);

  return {
    options,
    assumptions: [
      `Premiums are indicative 2025 rates for a main member aged 35-54, with age loading applied: under 35 x0.85, 55+ x1.3.`,
      `Child dependant premiums are per child per month. Adult premiums exclude any spouse premium.`,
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
  const { typicalCostZar, label } = { ...SCENARIOS[scenario] };
  const pct = plan.cover[COVER_KEY[scenario]];
  const medicalAidPaysZar = round2((typicalCostZar * pct) / 100);
  const outOfPocketZar = round2(typicalCostZar - medicalAidPaysZar);
  return {
    planId: plan.id,
    plan: `${plan.scheme} ${plan.plan}`,
    scenario: label,
    typicalCostZar,
    medicalAidPaysZar,
    outOfPocketZar,
    outOfPocketSharePct: round2((outOfPocketZar / typicalCostZar) * 100),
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

/** What the member pays for one event, the balance above the scheme rate. */
export function eventShare(plan: MedicalPlan, scenario: MedicalScenario, costZar?: number): number {
  const cost = costZar ?? SCENARIOS[scenario].typicalCostZar;
  const pct = plan.cover[COVER_KEY[scenario]];
  return round2(cost * (1 - pct / 100));
}

/** Expected out-of-pocket over a year for a mix of events. */
export function annualShortfall(plan: MedicalPlan, mix: EventMix = DEFAULT_EVENT_MIX): number {
  const gp = eventShare(plan, "gp_visit") * mix.gpVisitsPerYear;
  const specialist = eventShare(plan, "specialist") * mix.specialistVisitsPerYear;
  const chronic = eventShare(plan, "chronic_medication", mix.chronicMonthlyZar) * 12;
  return round2(gp + specialist + chronic);
}
