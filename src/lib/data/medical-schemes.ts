/**
 * Indicative South African medical scheme dataset.
 * Premiums are approximate 2025 main-member (35-54 band) monthly rates in ZAR.
 * Verify against each scheme's published benefit guide before purchasing.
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

export interface MedicalPlan {
  id: string;
  scheme: string;
  plan: string;
  tier: "hospital-only" | "saver" | "comprehensive";
  /** Main member monthly premium, 35-54 band. */
  adultMonthlyZar: number;
  /** Premium per child dependant per month. */
  childMonthlyZar: number;
  cover: CoverPct;
  highlight: string;
  finePrintCatch: string;
}

export const MEDICAL_PLANS: MedicalPlan[] = [
  {
    id: "bonitas-bonstart-plus",
    scheme: "Bonitas",
    plan: "BonStart Plus",
    tier: "hospital-only",
    adultMonthlyZar: 2040,
    childMonthlyZar: 610,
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
    adultMonthlyZar: 2150,
    childMonthlyZar: 720,
    cover: { gp: 70, specialist: 60, dayClinic: 90, hospital: 100, chronicMeds: 100 },
    highlight: "Partial day-to-day cover with wellness-linked benefits.",
    finePrintCatch:
      "GP and specialist cover is partial, so the balance is yours. Wellness-linked benefits depend on engagement and the scheme's current rules.",
  },
  {
    id: "momentum-evolve",
    scheme: "Momentum Health",
    plan: "Evolve",
    tier: "comprehensive",
    adultMonthlyZar: 2176,
    childMonthlyZar: 680,
    cover: { gp: 80, specialist: 70, dayClinic: 100, hospital: 100, chronicMeds: 100 },
    highlight: "Broader day-to-day cover with full day-clinic benefit.",
    finePrintCatch:
      "Premiums rise with each dependant, and 70% specialist cover still leaves a balance to pay.",
  },
  {
    id: "medihelp-medmove",
    scheme: "Medihelp",
    plan: "MedMove",
    tier: "hospital-only",
    adultMonthlyZar: 1690,
    childMonthlyZar: 520,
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
    adultMonthlyZar: 2080,
    childMonthlyZar: 690,
    cover: { gp: 60, specialist: 60, dayClinic: 90, hospital: 100, chronicMeds: 100 },
    highlight: "Balanced mid-range option with partial day-to-day cover.",
    finePrintCatch:
      "Non-network hospitals can trigger co-payments. Check the network list before you sign.",
  },
];
