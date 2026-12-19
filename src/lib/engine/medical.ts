import {
  MEDICAL_PLANS,
  SCENARIOS,
  type CoverPct,
  type MedicalPlan,
  type MedicalScenario,
} from "@/lib/data/medical-schemes";
import { formatZar, matchesProvider, pctOfCents, round2, toCents, toZar } from "./money";

/** The people a medical premium covers. Under community rating only the counts matter. */
export interface MedicalHousehold {
  children: number;
  /** Total adults on the policy, including the main member. */
  adults?: number;
  /** Ages of the child dependants, one per child. A dependant at or over the scheme's child age pays the adult rate. */
  childAges?: number[];
  /** Principal member's age, used only for a late-joiner penalty. */
  ageYears?: number;
  /** Creditable years of prior South African scheme cover (cover before 21 does not count). */
  creditableCoverYears?: number;
}

/**
 * The maximum late-joiner penalty for a principal member, per Regulation 13 of
 * the Medical Schemes Act: Z = age - (35 + creditable years), banded at 5% for
 * 1-4 years, 25% for 5-14, 50% for 15-24 and 75% for 25 or more. It is the one
 * age-related surcharge the law allows, and it is never a rate loading. (Formula and
 * the 1-4 band at 5% confirmed against CMS Registrar rulings, Oct 2026 / Aug 2024.)
 */
export function lateJoinerPenaltyPct(age: number, creditableYears: number): number {
  // Direct-call guard: NaN comparisons fall through every band to the 75% maximum, the
  // worst possible default for a missing input. Unknown history is no penalty here; the
  // caller decides absence vs zero (lateJoinerPenaltyCents returns null upstream).
  if (!Number.isFinite(age) || !Number.isFinite(creditableYears)) return 0;
  const years = Math.floor(Math.max(0, age - (35 + Math.max(0, creditableYears))));
  if (years <= 0) return 0;
  if (years <= 4) return 5;
  if (years <= 14) return 25;
  if (years <= 24) return 50;
  return 75;
}

/**
 * The penalty on the principal contribution, or null when it cannot be
 * computed. Unknown history is absent, never a displayed R0: R0 reads as
 * "assessed, no penalty", which is a claim nobody made.
 */
export function lateJoinerPenaltyCents(
  plan: MedicalPlan,
  household: MedicalHousehold,
): { pct: number; cents: number } | null {
  if (household.ageYears === undefined || household.creditableCoverYears === undefined) {
    return null;
  }
  const pct = lateJoinerPenaltyPct(household.ageYears, household.creditableCoverYears);
  return { pct, cents: Math.round((toCents(plan.principalMonthlyZar) * pct) / 100) };
}

/**
 * One household's monthly premium in cents at the scheme's published community
 * rates: the principal member, each adult dependant, each child dependant.
 *
 * No age loading is applied. The Medical Schemes Act 131 of 1998, s29(1)(n),
 * allows contributions to differ only by income and number of dependants, so
 * ageing a member never changes the rate. A dependant's age only decides which
 * published category they fall in: a "child" over the scheme's child age is an
 * adult dependant, and a scheme charges for a bounded number of children. A
 * late-joiner penalty, when its inputs are known, is added on the principal's
 * contribution because that is the only member whose history is collected.
 */
export function householdPremiumCents(plan: MedicalPlan, household: MedicalHousehold): number {
  // Counts are people: fractional or non-finite direct-call values truncate/clamp to the
  // whole-person counts the schemas enforce, never 1.5 dependants or a NaN premium.
  const adults = Number.isFinite(household.adults)
    ? Math.max(1, Math.floor(household.adults as number))
    : 1;
  const children = Number.isFinite(household.children)
    ? Math.max(0, Math.floor(household.children))
    : 0;
  const childAgeLimit = plan.childRateBelowAge;

  let adultDependants = adults - 1;
  let childDependants = 0;
  for (let index = 0; index < children; index += 1) {
    const age = household.childAges?.[index];
    if (childAgeLimit !== undefined && age !== undefined && age >= childAgeLimit) {
      adultDependants += 1;
    } else if (household.childAges !== undefined && age === undefined) {
      // Ages were given but do not cover this child. The tool schemas reject
      // a partial list, so this only guards direct engine calls: never price
      // an unlisted child at the child rate on the strength of a sibling's age.
      adultDependants += 1;
    } else {
      childDependants += 1;
    }
  }

  // A scheme charges for a bounded number of children; the rest are covered free.
  const chargedChildren = Math.min(childDependants, plan.maxChargedChildren ?? childDependants);
  return (
    toCents(plan.principalMonthlyZar) +
    (lateJoinerPenaltyCents(plan, household)?.cents ?? 0) +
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
  /** Absent when no budget was given: there is nothing to be within. */
  withinBudget?: boolean;
  highlight: string;
  finePrintCatch: string;
  effectiveFrom: string;
  rateCardVersion: string;
  sourceUrl: string;
  /** Absent when age and prior cover were not given: unknown is not R0. */
  lateJoinerPenaltyPct?: number;
  lateJoinerPenaltyZar?: number;
  /** Share of the scheme rate paid per benefit bucket, for side-by-side comparison. */
  gpCoverPct: number;
  specialistCoverPct: number;
  dayClinicCoverPct: number;
  admissionCoverPct: number;
  chronicMedsCoverPct: number;
  /** Per-event co-payments the benefit guide states as rand amounts, when it states them. */
  gpCopayZar?: number;
  specialistCopayZar?: number;
  admissionCopayZar?: number;
  dayToDayNote?: string;
  waitingPeriodNote?: string;
}

export interface MedicalSearchInput extends MedicalHousehold {
  maxMonthlyBudgetZar?: number;
  providers?: string[];
  tiers?: Array<MedicalPlan["tier"]>;
  limit?: number;
}

export function searchMedical(input: MedicalSearchInput = {} as MedicalSearchInput): {
  options: MedicalOption[];
  assumptions: string[];
} {
  input = input ?? ({} as MedicalSearchInput);
  if (!Number.isFinite(input.children as unknown)) input.children = 0;
  if ((input.children as number) < 0) input.children = 0;
  if ((input.children as number) > 10) input.children = 10;
  const options = MEDICAL_PLANS.map((p) => {
    const monthlyPremiumZar = toZar(householdPremiumCents(p, input));
    const penalty = lateJoinerPenaltyCents(p, input);
    return {
      planId: p.id,
      scheme: p.scheme,
      plan: p.plan,
      tier: p.tier,
      monthlyPremiumZar,
      ...(input.maxMonthlyBudgetZar === undefined
        ? {}
        : { withinBudget: monthlyPremiumZar <= input.maxMonthlyBudgetZar }),
      highlight: p.highlight,
      finePrintCatch: p.finePrintCatch,
      effectiveFrom: p.effectiveFrom,
      rateCardVersion: p.rateCardVersion,
      sourceUrl: p.sourceUrl,
      ...(penalty
        ? { lateJoinerPenaltyPct: penalty.pct, lateJoinerPenaltyZar: toZar(penalty.cents) }
        : {}),
      gpCoverPct: p.cover.gp,
      specialistCoverPct: p.cover.specialist,
      dayClinicCoverPct: p.cover.dayClinic,
      admissionCoverPct: p.cover.hospital,
      chronicMedsCoverPct: p.cover.chronicMeds,
      ...(p.gpCopayZar !== undefined ? { gpCopayZar: p.gpCopayZar } : {}),
      ...(p.specialistCopayZar !== undefined ? { specialistCopayZar: p.specialistCopayZar } : {}),
      ...(p.admissionCopayZar !== undefined ? { admissionCopayZar: p.admissionCopayZar } : {}),
      ...(p.dayToDayNote !== undefined ? { dayToDayNote: p.dayToDayNote } : {}),
      ...(p.waitingPeriodNote !== undefined ? { waitingPeriodNote: p.waitingPeriodNote } : {}),
    };
  }).sort((a, b) => a.monthlyPremiumZar - b.monthlyPremiumZar);

  const filtered = options
    .filter((option) => matchesProvider(option.scheme, input.providers))
    .filter(
      (option) => !input.tiers || input.tiers.length === 0 || input.tiers.includes(option.tier),
    )
    .slice(
      0,
      Number.isFinite(input.limit) && (input.limit as number) >= 0
        ? (input.limit as number)
        : undefined,
    );

  return {
    options: filtered,
    assumptions: [
      "Premiums are each scheme's published 2027 community rates: the principal member, each adult dependant and each child dependant. Contributions may not vary by age or health (Medical Schemes Act 131 of 1998, s29(1)(n)), so no age loading is applied.",
      "Each additional adult pays the adult-dependant rate and each child the child rate, up to a scheme's charged maximum; children beyond it are covered free. A dependant at or over the scheme's child age pays the adult rate. Student extensions, savings accounts and waiting periods are not modelled.",
      "The late-joiner penalty is the Regulation 13 band on the principal member's contribution, applied only when both age and creditable cover years are given. Dependant penalties are not modelled.",
      "Chronic medicine for recognised disease-list conditions is covered in full on these plans, so a chronic-spend figure does not move the totals; non-formulary and non-listed medicine is not modelled.",
      "Actual premiums depend on the scheme's current rate card, network and underwriting.",
      `Showing ${filtered.length} of ${MEDICAL_PLANS.length} medical plans in this dataset.`,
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

/**
 * What the member pays for one event, in cents. Where the plan's guide
 * states the event as a fixed co-payment, that co-payment is the member
 * share — pricing it instead as the residual of a cover percentage invented
 * a different (and wrong) number for the same visit. Only buckets with no
 * stated co-payment fall back to the cover-share residual.
 */
/** The per-event share before any annual family limit or covered-visit structure. */
function rawMemberShareCents(
  plan: MedicalPlan,
  scenario: MedicalScenario,
  costZar?: number,
): number {
  const costCents = toCents(costZar ?? SCENARIOS[scenario].typicalCostZar);
  const copay =
    scenario === "gp_visit"
      ? plan.gpCopayZar
      : scenario === "specialist"
        ? plan.specialistCopayZar
        : scenario === "hospital_admission"
          ? plan.admissionCopayZar
          : undefined;
  if (copay !== undefined) return Math.min(toCents(copay), costCents);
  const pct = plan.cover[COVER_KEY[scenario]];
  return costCents - pctOfCents(costCents, pct);
}

export function memberShareCents(
  plan: MedicalPlan,
  scenario: MedicalScenario,
  costZar?: number,
): number {
  if (scenario !== "specialist") return rawMemberShareCents(plan, scenario, costZar);
  const costCents = toCents(costZar ?? SCENARIOS.specialist.typicalCostZar);
  // A single simulated visit is the year's first: a covered visit (Bonitas) or the start
  // of the family's annual specialist benefit (Medihelp) is what it prices against.
  if (plan.specialistCoveredVisitsPerYear) {
    const coveredCents = toCents(plan.specialistCoveredValueZar ?? 0);
    return Math.max(0, costCents - coveredCents);
  }
  if (plan.specialistBenefitLimitZar !== undefined) {
    return Math.max(0, costCents - toCents(plan.specialistBenefitLimitZar));
  }
  return rawMemberShareCents(plan, scenario, costZar);
}

/** What the family pays for a year of specialist visits, honouring the plan's structure. */
function specialistAnnualCents(plan: MedicalPlan, visitsPerYear: number): number {
  const visits = Math.max(0, Math.trunc(visitsPerYear));
  if (visits === 0) return 0;
  const costCents = toCents(SCENARIOS.specialist.typicalCostZar);
  if (plan.specialistBenefitLimitZar !== undefined) {
    // The scheme pays the first R1 100 of specialist costs per family per year.
    return Math.max(0, costCents * visits - toCents(plan.specialistBenefitLimitZar));
  }
  const rawCents = rawMemberShareCents(plan, "specialist");
  if (plan.specialistCoveredVisitsPerYear) {
    // The covered value is a family total across the covered visits (Bonitas 2027
    // brochure: "Limited to 2 visits per family up to R2 590", basket including
    // prescribed medicine and radiology), so inside those visits the member pays
    // whatever of their combined cost exceeds R2 590; after them, the co-payment.
    const coveredCount = Math.min(visits, plan.specialistCoveredVisitsPerYear);
    const coveredTotalCents = costCents * coveredCount;
    const coveredShareCents = Math.max(
      0,
      coveredTotalCents - toCents(plan.specialistCoveredValueZar ?? 0),
    );
    return coveredShareCents + rawCents * (visits - coveredCount);
  }
  return rawCents * visits;
}

export function outOfPocket(plan: MedicalPlan, scenario: MedicalScenario) {
  const { typicalCostZar, label } = SCENARIOS[scenario];
  const typicalCostCents = toCents(typicalCostZar);
  const outOfPocketCents = memberShareCents(plan, scenario, typicalCostZar);
  const medicalAidPaysCents = typicalCostCents - outOfPocketCents;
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
  /**
   * Hospital admissions expected in the year. Defaults to 0 — an admission
   * frequency invented by the desk would move every plan's annual total by
   * a guess — so admissions enter the gap only when stated.
   */
  admissionsPerYear: number;
}

export const DEFAULT_EVENT_MIX: EventMix = {
  gpVisitsPerYear: 4,
  specialistVisitsPerYear: 2,
  chronicMonthlyZar: SCENARIOS.chronic_medication.typicalCostZar,
  admissionsPerYear: 0,
};

/** What the member pays for one event, in cents (see memberShareCents). */
export function eventShareCents(
  plan: MedicalPlan,
  scenario: MedicalScenario,
  costZar?: number,
): number {
  return memberShareCents(plan, scenario, costZar);
}

/** What the member pays for one event, the balance above the scheme rate. */
export function eventShare(plan: MedicalPlan, scenario: MedicalScenario, costZar?: number): number {
  return toZar(eventShareCents(plan, scenario, costZar));
}

/** Expected out-of-pocket over a year for a mix of events, in cents. */
export function annualShortfallCents(plan: MedicalPlan, mix: EventMix = DEFAULT_EVENT_MIX): number {
  const gp = eventShareCents(plan, "gp_visit") * mix.gpVisitsPerYear;
  const specialist = specialistAnnualCents(plan, mix.specialistVisitsPerYear);
  const chronic = eventShareCents(plan, "chronic_medication", mix.chronicMonthlyZar) * 12;
  const admissions = eventShareCents(plan, "hospital_admission") * mix.admissionsPerYear;
  return gp + specialist + chronic + admissions;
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
  /** Absent when age and prior cover were not given: unknown is not R0. */
  lateJoinerPenaltyPct?: number;
  lateJoinerPenaltyZar?: number;
  gpCoverPct: number;
  specialistCoverPct: number;
  dayClinicCoverPct: number;
  admissionCoverPct: number;
  chronicMedsCoverPct: number;
  gpCopayZar?: number;
  specialistCopayZar?: number;
  admissionCopayZar?: number;
  dayToDayNote?: string;
  waitingPeriodNote?: string;
}

export interface MedicalYearOption extends MedicalYearCost {
  /** Absent when no budget was given: there is nothing to be within. */
  withinBudget?: boolean;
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
  const penalty = lateJoinerPenaltyCents(plan, household);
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
    ...(penalty
      ? { lateJoinerPenaltyPct: penalty.pct, lateJoinerPenaltyZar: toZar(penalty.cents) }
      : {}),
    gpCoverPct: plan.cover.gp,
    specialistCoverPct: plan.cover.specialist,
    dayClinicCoverPct: plan.cover.dayClinic,
    admissionCoverPct: plan.cover.hospital,
    chronicMedsCoverPct: plan.cover.chronicMeds,
    ...(plan.gpCopayZar !== undefined ? { gpCopayZar: plan.gpCopayZar } : {}),
    ...(plan.specialistCopayZar !== undefined
      ? { specialistCopayZar: plan.specialistCopayZar }
      : {}),
    ...(plan.admissionCopayZar !== undefined ? { admissionCopayZar: plan.admissionCopayZar } : {}),
    ...(plan.dayToDayNote !== undefined ? { dayToDayNote: plan.dayToDayNote } : {}),
    ...(plan.waitingPeriodNote !== undefined ? { waitingPeriodNote: plan.waitingPeriodNote } : {}),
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
    admissionsPerYear?: number;
    providers?: string[];
    tiers?: Array<MedicalPlan["tier"]>;
    limit?: number;
  },
): { options: MedicalYearOption[]; mix: EventMix; assumptions: string[] } {
  input = (input ?? {}) as typeof input;
  if (!Number.isFinite(input.children)) input.children = 0;
  if (input.children < 0) input.children = 0;
  if (input.children > 10) input.children = 10;
  const mix: EventMix = {
    gpVisitsPerYear: input.gpVisitsPerYear ?? DEFAULT_EVENT_MIX.gpVisitsPerYear,
    specialistVisitsPerYear:
      input.specialistVisitsPerYear ?? DEFAULT_EVENT_MIX.specialistVisitsPerYear,
    chronicMonthlyZar: input.chronicMonthlyZar ?? DEFAULT_EVENT_MIX.chronicMonthlyZar,
    admissionsPerYear: input.admissionsPerYear ?? DEFAULT_EVENT_MIX.admissionsPerYear,
  };

  const options = MEDICAL_PLANS.map((plan) => {
    const cost = medicalYearForHousehold(plan, input, mix);
    return {
      ...cost,
      ...(input.maxMonthlyBudgetZar === undefined
        ? {}
        : { withinBudget: cost.monthlyPremiumZar <= input.maxMonthlyBudgetZar }),
    };
  }).sort((a, b) => a.annualTotalZar - b.annualTotalZar);

  const filtered = options
    .filter((option) => matchesProvider(option.scheme, input.providers))
    .filter(
      (option) => !input.tiers || input.tiers.length === 0 || input.tiers.includes(option.tier),
    )
    .slice(
      0,
      Number.isFinite(input.limit) && (input.limit as number) >= 0
        ? (input.limit as number)
        : undefined,
    );

  return {
    options: filtered,
    mix,
    assumptions: [
      `Twelve months of premiums plus out-of-pocket for ${mix.gpVisitsPerYear} GP visits, ${mix.specialistVisitsPerYear} specialist visits and ${formatZar(mix.chronicMonthlyZar)} of chronic medication a month${mix.admissionsPerYear > 0 ? `, plus ${mix.admissionsPerYear} hospital admission${mix.admissionsPerYear === 1 ? "" : "s"}` : "; hospital admissions are excluded because none were stated"}. Where a plan's guide states a co-payment for an event, that co-payment is the member share; otherwise the balance above the scheme rate is used.`,
      "Premiums are each scheme's published 2027 community rates: principal, adult dependant and child. No age loading is applied; the Medical Schemes Act allows contributions to differ only by income and number of dependants.",
      "Each additional adult pays the adult-dependant rate and each child the child rate, up to a scheme's charged maximum. A dependant at or over the scheme's child age pays the adult rate. Student extensions and savings accounts are not modelled.",
      "The late-joiner penalty is the Regulation 13 band on the principal member's contribution, applied only when both age and creditable cover years are given. Dependant penalties are not modelled.",
      "Chronic medicine for recognised disease-list conditions is covered in full on these plans, so a chronic-spend figure does not move the totals; non-formulary and non-listed medicine is not modelled.",
      "The out-of-pocket figure uses typical benchmark costs, not a quote for specific treatment.",
      `Showing ${filtered.length} of ${MEDICAL_PLANS.length} medical plans in this dataset.`,
    ],
  };
}
