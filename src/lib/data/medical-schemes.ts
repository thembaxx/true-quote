/**
 * South African medical scheme dataset.
 *
 * Every contribution is a published 2027 rate-card figure, read from the
 * scheme's own document (the URL on each row). Medical schemes are community
 * rated under the Medical Schemes Act 131 of 1998, s29(1)(n): contributions may
 * vary only by income and number of dependants, never by a member's age or
 * health. A row therefore carries a principal, an adult-dependant and a child
 * contribution, and nothing is loaded on top for age.
 *
 * The 2027 benefit year begins on 1 January for every row here. Discovery
 * Health aligned its year to January from 2027 (its 2026 rates ran from
 * 1 April), so its 2027 table takes effect on 1 January 2027 like the rest.
 *
 * Cover percentages were re-verified against the schemes' 2027 benefit
 * guides in December 2026. Each bucket is the share of the scheme rate paid
 * for a typical benchmark event (see SCENARIOS), so a fixed co-payment
 * becomes a percentage of that benchmark and visit or rand limits that a
 * percentage cannot express are stated in the fine-print catch instead.
 *
 * What this dataset does not carry: network hospital lists, day-to-day limits,
 * savings balances, waiting periods, late-joiner penalties or student extensions
 * beyond a scheme's child age. Those are on IMPOSSIBLE.md or stated as
 * assumptions in the engine.
 */

import type { RateCardMeta } from "./rate-card";
import { publishedRateCardIsCurrent } from "./rate-card";

export type { RateCardMeta } from "./rate-card";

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

/**
 * Where a row's figures come from, so a stale table can be named and retired.
 * Defined once in `./rate-card` and shared with the indicative datasets; a
 * medical row is published, so its `sourceUrl` is never null.
 */
export interface MedicalPlan extends RateCardMeta {
  sourceUrl: string;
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
  /**
   * Co-payments stated in the plan's own benefit guide, where the guide
   * states them as a per-event rand amount. Absent when the guide states no
   * such amount (a percentage, a shared family limit, or no benefit) —
   * never derived from the cover percentage.
   */
  gpCopayZar?: number;
  specialistCopayZar?: number;
  admissionCopayZar?: number;
  /**
   * Specialist visits covered per family per year before any co-payment applies, and the
   * total value covered across them (Bonitas 2027 brochure: "Limited to 2 visits per
   * family up to R2 590", then the R285 co-payment per visit).
   */
  specialistCoveredVisitsPerYear?: number;
  specialistCoveredValueZar?: number;
  /**
   * Total specialist benefit the scheme pays per family per year; the member pays the
   * rest (Medihelp Member Guide 2027, Summary of benefits: R1 100 per family per year
   * at network specialists).
   */
  specialistBenefitLimitZar?: number;
  /**
   * How day-to-day cover works, as a short phrase taken verbatim from the
   * plan's fine print above. Absent only when the guide states nothing.
   */
  dayToDayNote?: string;
  /**
   * Waiting-period terms stated in the plan's own documents. No row carries
   * this yet: the guides read for these five plans state waiting periods in
   * scheme rules documents not yet loaded, and inventing months would break
   * the provenance rule. The field exists so sourced values slot in.
   */
  waitingPeriodNote?: string;
}

/**
 * A rate row is current while its effective year is the current year or later.
 * A scheme year is annual: once the calendar year turns, last year's card is
 * superseded even if its twelve months have not run out, so it stops being
 * trusted and `pnpm check` fails until the data is refreshed.
 */
export function rateCardIsCurrent(plan: MedicalPlan, now: Date = new Date()): boolean {
  return publishedRateCardIsCurrent(plan, now);
}

export const MEDICAL_PLANS: MedicalPlan[] = [
  {
    id: "bonitas-bonstart-plus",
    scheme: "Bonitas",
    plan: "BonStart Plus",
    tier: "hospital-only",
    principalMonthlyZar: 2189,
    adultDependantMonthlyZar: 2082,
    childMonthlyZar: 965,
    childRateBelowAge: 25, // "dependants up to age 24 pay child rates" (2027 plan brochure)
    effectiveFrom: "2027-01-01", // 2027 benefit year; the comparison table does not restate the date
    rateCardVersion: "Bonitas 2027 Contribution Increase Comparison",
    sourceUrl:
      "https://www.bonitas.co.za/wp-content/uploads/2026/09/2027_Contribution_Increase_Comparison.pdf",
    cover: { gp: 89, specialist: 82, dayClinic: 100, hospital: 99, chronicMeds: 100 },
    highlight: "Strong in-hospital cover at 99% of scheme tariff.",
    finePrintCatch:
      "Non-network hospital admission adds R13 230 (network: R1 290 co-payment). Specialist (GP-referred): 2 per family to R2 590, then R285 per visit. Chronic medicine from DSP only or 30% co-payment. Network GP visits unlimited (authorisation after 10th) at R80 per visit.",
    gpCopayZar: 80,
    specialistCopayZar: 285,
    specialistCoveredVisitsPerYear: 2,
    specialistCoveredValueZar: 2590,
    admissionCopayZar: 1290,
    dayToDayNote: "Network GP visits unlimited",
  },
  {
    id: "discovery-essential-smart",
    scheme: "Discovery Health",
    plan: "Essential Smart",
    tier: "saver",
    principalMonthlyZar: 2332,
    adultDependantMonthlyZar: 2332,
    childMonthlyZar: 2332,
    maxChargedChildren: 3,
    effectiveFrom: "2027-01-01", // 2027 contributions take effect 1 January 2027 (scheme year aligned to January)
    rateCardVersion: "Discovery Health Medical Scheme 2027 contributions table",
    sourceUrl:
      "https://www.discovery.co.za/wcm/discoverycoza/assets/faz/medical-aid/2027/benefit-information/contribution-table.pdf",
    cover: { gp: 82, specialist: 0, dayClinic: 100, hospital: 92, chronicMeds: 100 },
    highlight: "Partial day-to-day cover with wellness-linked benefits.",
    finePrintCatch:
      "Hospital admission carries an R8 050 upfront payment. Specialist visits are not a defined benefit (limited Personal Health Fund cover only). Day surgery only for defined Day Surgery Network procedures. Smart network GPs carry a R135 co-payment per visit. Three children are charged.",
    gpCopayZar: 135,
    admissionCopayZar: 8050,
    dayToDayNote: "Smart network GPs",
  },
  {
    id: "momentum-evolve",
    scheme: "Momentum Health",
    plan: "Evolve",
    tier: "hospital-only",
    principalMonthlyZar: 2176,
    adultDependantMonthlyZar: 2176,
    childMonthlyZar: 2176,
    maxChargedChildren: 3,
    childRateBelowAge: 21, // "child rates apply to child dependants younger than 21" (2027 brochure)
    effectiveFrom: "2027-01-01", // 2027 benefit year; the brochure does not restate the date
    rateCardVersion: "Momentum Medical Scheme 2027 brochure, individual contributions",
    sourceUrl:
      "https://eb.aon.co.za/media/q22npnhe/2027_momentum_medical_scheme_marketing_brochure.pdf",
    cover: { gp: 0, specialist: 0, dayClinic: 90, hospital: 98, chronicMeds: 100 },
    highlight: "Full hospital cover at Evolve Network hospitals with no overall annual limit.",
    finePrintCatch:
      "No day-to-day cover from risk: face-to-face GP and specialist visits are yours (HealthSaver adds 4 virtual GP consultations yearly). Major medical events carry a R2 100 co-payment per authorisation. Chronic medicine must be obtained at State facilities. Up to three children charged.",
    admissionCopayZar: 2100,
    dayToDayNote: "No day-to-day cover from risk",
  },
  {
    id: "medihelp-medmove",
    scheme: "Medihelp",
    plan: "MedMove",
    tier: "hospital-only",
    principalMonthlyZar: 1848,
    adultDependantMonthlyZar: 1848,
    childMonthlyZar: 1848,
    childRateBelowAge: 26, // "child dependant <26 years" (2027 Member Guide)
    effectiveFrom: "2027-01-01", // 2027 benefit year, per the 2027 Member Guide
    rateCardVersion: "Medihelp 2027 Member Guide, monthly contributions",
    sourceUrl:
      "https://www.medihelp.co.za/docs/default-source/about-medihelp-2027/guides/member-guide-2027-lr.pdf",
    cover: { gp: 81, specialist: 69, dayClinic: 100, hospital: 100, chronicMeds: 100 },
    highlight: "Hospital cover at 100% of scheme tariff.",
    finePrintCatch:
      "Day procedures outside the day-procedure network leave first R13 520 to you. Specialist visits share R1 100 per family a year at network specialists. Network GP visits unlimited (authorisation after sixth) with first R140 per visit yours. R1 848 is the above-R900-income rate; students pay R864.",
    gpCopayZar: 140,
    specialistBenefitLimitZar: 1100,
    dayToDayNote: "Network GP visits unlimited",
  },
  {
    id: "bestmed-beat1",
    scheme: "Bestmed",
    plan: "Beat1",
    tier: "hospital-only",
    principalMonthlyZar: 2712,
    adultDependantMonthlyZar: 2106,
    childMonthlyZar: 1109,
    maxChargedChildren: 3,
    childRateBelowAge: 24, // "dependants under the age of 24 years are regarded as child dependants" (2027 brochure, verified against the PDF)
    effectiveFrom: "2027-01-01", // 2027 benefit year (brochure updated September 2026)
    rateCardVersion: "Bestmed Beat1 Product Brochure 2027 (updated September 2026)",
    sourceUrl:
      "https://www.bestmed.co.za/-/media/project/bestmed/downloads/member_guides/2027/beat/beat-1-product-brochure-2027.pdf",
    cover: { gp: 0, specialist: 0, dayClinic: 100, hospital: 100, chronicMeds: 100 },
    highlight: "Hospital cover at 100% of scheme tariff with no savings account.",
    finePrintCatch:
      "Specialised scans share a R21 757 family limit. Hospital plan only: out-of-hospital GP, specialist and acute medicine costs are yours, except some preventative care. CDL chronic medicine covered on formulary (30% co-payment off formulary); non-CDL chronic medicine is not covered.",
    dayToDayNote: "Hospital plan only",
  },
];
