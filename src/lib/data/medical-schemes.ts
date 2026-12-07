/**
 * South African medical scheme dataset.
 *
 * Every contribution is a published 2026 rate-card figure, read from the
 * scheme's own document (the URL on each row). Medical schemes are community
 * rated under the Medical Schemes Act 131 of 1998, s29(1)(n): contributions may
 * vary only by income and number of dependants, never by a member's age or
 * health. A row therefore carries a principal, an adult-dependant and a child
 * contribution, and nothing is loaded on top for age.
 *
 * The 2026 benefit year begins on 1 January unless the scheme's rate table says
 * otherwise. Discovery Health's 2026 table is effective from 1 April 2026,
 * because its 2025 rates ran from January to March.
 *
 * What this dataset does not carry: network hospital lists, day-to-day limits,
 * savings balances, waiting periods, late-joiner penalties or student extensions
 * beyond a scheme's child age. Those are on IMPOSSIBLE.md or stated as
 * assumptions in the engine.
 */

export type MedicalScenario =
  | "gp_visit"
  | "specialist"
  | "day_surgery"
  | "hospital_admission"
  | "chronic_medication";

export interface ScenarioBenchmark {
  label: string;
  typicalCostZar: number;
  note: string;
}

export const SCENARIOS: Record<MedicalScenario, ScenarioBenchmark> = {
  gp_visit: {
    label: "GP visit",
    typicalCostZar: 750,
    note: "Private GP consultation, indicative 2025 rate",
  },
  specialist: {
    label: "Specialist consultation",
    typicalCostZar: 1600,
    note: "Specialist consult at a scheme-rate benchmark",
  },
  day_surgery: {
    label: "Day surgery",
    typicalCostZar: 22000,
    note: "Day-clinic procedure including theatre and anaesthetist",
  },
  hospital_admission: {
    label: "Hospital admission (3 nights)",
    typicalCostZar: 95000,
    note: "Private hospital, moderate surgery",
  },
  chronic_medication: {
    label: "Chronic medication (per month)",
    typicalCostZar: 1250,
    note: "Monthly chronic medication basket",
  },
};

/** Percentage of the scheme rate the scheme pays, per benefit bucket. */
export interface CoverPct {
  gp: number;
  specialist: number;
  dayClinic: number;
  hospital: number;
  chronicMeds: number;
}

/** Where a row's figures come from, so a stale table can be named and retired. */
export interface RateCardMeta {
  /** First day the published contributions apply, ISO 8601 date. */
  effectiveFrom: string;
  /** The scheme document and version the row was read from. */
  rateCardVersion: string;
  /** The scheme's own document, so any figure can be re-checked. */
  sourceUrl: string;
}

export interface MedicalPlan extends RateCardMeta {
  id: string;
  scheme: string;
  plan: string;
  tier: "hospital-only" | "saver" | "comprehensive";
  /** Monthly contribution for the principal member. */
  principalMonthlyZar: number;
  /** Monthly contribution for each adult dependant (spouse, partner, adult child). */
  adultDependantMonthlyZar: number;
  /** Monthly contribution for each child dependant. */
  childMonthlyZar: number;
  /** Children the scheme charges for; beyond this a child is covered free. */
  maxChargedChildren?: number;
  /**
   * A dependant younger than this pays the child rate; at or over it, the
   * adult-dependant rate. Undefined when the scheme does not publish a child
   * age, in which case every child pays the child rate.
   */
  childRateBelowAge?: number;
  cover: CoverPct;
  highlight: string;
  finePrintCatch: string;
}

/**
 * A rate row is current while its effective year is the current year or later.
 * A scheme year is annual: once the calendar year turns, last year's card is
 * superseded even if its twelve months have not run out, so it stops being
 * trusted and `pnpm check` fails until the data is refreshed.
 */
export function rateCardIsCurrent(plan: MedicalPlan, now: Date = new Date()): boolean {
  const effective = new Date(`${plan.effectiveFrom}T00:00:00Z`);
  if (Number.isNaN(effective.getTime())) return false;
  return effective.getUTCFullYear() >= now.getUTCFullYear();
}

export const MEDICAL_PLANS: MedicalPlan[] = [
  {
    id: "bonitas-bonstart-plus",
    scheme: "Bonitas",
    plan: "BonStart Plus",
    tier: "hospital-only",
    principalMonthlyZar: 2040,
    adultDependantMonthlyZar: 1940,
    childMonthlyZar: 899,
    childRateBelowAge: 25, // "dependants up to age 24 pay child rates"
    effectiveFrom: "2026-01-01", // 2026 benefit year; the rate table does not restate the date
    rateCardVersion: "Bonitas 2026 Contribution Increase Comparison",
    sourceUrl:
      "https://www.bonitas.co.za/wp-content/uploads/2025/09/2026-Contribution_Increase_Comparison-3.pdf",
    cover: { gp: 0, specialist: 0, dayClinic: 80, hospital: 100, chronicMeds: 100 },
    highlight: "Strong in-hospital cover with a lower monthly premium.",
    finePrintCatch:
      "Hospital-focused: R0 day-to-day benefit. GP and specialist visits are paid in full by you, and day-clinic cover pays 80% of the scheme rate.",
  },
  {
    id: "discovery-essential-smart",
    scheme: "Discovery Health",
    plan: "Essential Smart",
    tier: "saver",
    principalMonthlyZar: 2161,
    adultDependantMonthlyZar: 2161,
    childMonthlyZar: 2161,
    maxChargedChildren: 3,
    effectiveFrom: "2026-04-01", // stated on the rate table
    rateCardVersion: "DHMS Annexure A(b) 2026 rate table, first submission (26 09 2025)",
    sourceUrl:
      "https://www.discovery.co.za/assets/discoverycoza/medical-aid/about-dhms/annexure-ab-rate-table-first-submission.pdf",
    cover: { gp: 70, specialist: 60, dayClinic: 90, hospital: 100, chronicMeds: 100 },
    highlight: "Partial day-to-day cover with wellness-linked benefits.",
    finePrintCatch:
      "GP and specialist cover is partial, so the balance is yours. Wellness-linked benefits depend on engagement and the scheme's current rules. A maximum of three children are charged.",
  },
  {
    id: "momentum-evolve",
    scheme: "Momentum Health",
    plan: "Evolve",
    tier: "comprehensive",
    principalMonthlyZar: 2029,
    adultDependantMonthlyZar: 2029,
    childMonthlyZar: 2029,
    maxChargedChildren: 3,
    childRateBelowAge: 21, // "child rates apply to child dependants younger than 21"
    effectiveFrom: "2026-01-01", // 2026 benefit year; the brochure does not restate the date
    rateCardVersion: "Momentum Medical Scheme 2026 brochure, individual contributions",
    sourceUrl:
      "https://www.classmed.co.za/wp-content/uploads/2025/10/Momentum-Health-Brochure-2026.pdf",
    cover: { gp: 80, specialist: 70, dayClinic: 100, hospital: 100, chronicMeds: 100 },
    highlight: "Broader day-to-day cover with full day-clinic benefit.",
    finePrintCatch:
      "Premiums rise with each dependant, and 70% specialist cover still leaves a balance to pay. Up to three children are charged.",
  },
  {
    id: "medihelp-medmove",
    scheme: "Medihelp",
    plan: "MedMove",
    tier: "hospital-only",
    principalMonthlyZar: 1734,
    adultDependantMonthlyZar: 1734,
    childMonthlyZar: 1734,
    childRateBelowAge: 26, // "child dependant <26 years"
    effectiveFrom: "2026-01-01", // per Medihelp's 2026 contribution increase notice
    rateCardVersion: "Medihelp MedMove! 2026 summary of plan benefits (MHKF001, Sept 2025)",
    sourceUrl:
      "https://www.classmed.co.za/wp-content/uploads/2025/10/Medihelp-Medmove-Summary-2026.pdf",
    cover: { gp: 0, specialist: 0, dayClinic: 70, hospital: 100, chronicMeds: 70 },
    highlight: "Lowest premium with full hospital cover.",
    finePrintCatch:
      "No day-to-day benefit: GP and specialist visits are paid in full by you, day-clinic cover pays 70% of the scheme rate, and chronic medication is covered at 70%.",
  },
  {
    id: "bestmed-beat1",
    scheme: "Bestmed",
    plan: "Beat1",
    tier: "saver",
    principalMonthlyZar: 2523,
    adultDependantMonthlyZar: 1959,
    childMonthlyZar: 1061,
    maxChargedChildren: 3,
    childRateBelowAge: 25, // "child dependants up to the age of 24"
    effectiveFrom: "2026-01-01", // "payable from 1 January 2026" in Annexure A
    rateCardVersion: "Bestmed 2026 Annexure A - Contribution Rules, A.5 Beat1",
    sourceUrl:
      "https://www.bestmed.co.za/-/media/project/bestmed/downloads/scheme-rules/rules-2026/2026-annexure-a---contribution-rules.pdf",
    cover: { gp: 60, specialist: 60, dayClinic: 90, hospital: 100, chronicMeds: 100 },
    highlight: "Balanced mid-range option with partial day-to-day cover.",
    finePrintCatch:
      "Non-network hospitals can trigger co-payments. Check the network list before you sign. Up to three children are charged.",
  },
];
