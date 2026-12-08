import { PERSONAL_INSURANCE_PLANS } from "./insurance-plans-personal";
import type { RateCardMeta } from "./rate-card";
import { INDICATIVE_2026_META } from "./rate-card";
import type { InsuranceProductId } from "@/lib/products";

/**
 * Indicative South African short-term and life insurance dataset.
 * ratePerMille = annual premium per R1 000 of sum insured (before minimum premium
 * and age surcharge). Rates are illustrative; real quotes depend on risk profile.
 * Every row carries the indicative dataset vintage from `./rate-card`; there is
 * no published rate card behind these figures, so `sourceUrl` stays null.
 */

export type InsuranceProduct = InsuranceProductId;

export interface InsurancePlan extends RateCardMeta {
  id: string;
  provider: string;
  plan: string;
  product: InsuranceProduct;
  ratePerMille: number;
  minMonthlyZar: number;
  excessZar: number;
  /** Percentage surcharge applied when the insured is over 60. */
  over60SurchargePct: number;
  highlight: string;
  finePrintCatch: string;
}

const VEHICLE_AND_HOME_PLANS: InsurancePlan[] = [
  {
    id: "outsurance-car",
    ...INDICATIVE_2026_META,
    provider: "OUTsurance",
    plan: "Car Comprehensive",
    product: "car",
    ratePerMille: 21.5,
    minMonthlyZar: 180,
    excessZar: 2500,
    over60SurchargePct: 10,
    highlight: "R21.50 per R1 000 of vehicle value a year, excess R2 500.",
    finePrintCatch: "Excess of R2 500 applies to each claim, and the rate rises for young drivers.",
  },
  {
    id: "king-price-car",
    ...INDICATIVE_2026_META,
    provider: "King Price",
    plan: "Car Comprehensive",
    product: "car",
    ratePerMille: 19,
    minMonthlyZar: 170,
    excessZar: 3000,
    over60SurchargePct: 8,
    highlight: "R19.00 per R1 000 of vehicle value a year, excess R3 000.",
    finePrintCatch:
      "Higher excess of R3 000. Tracking may be required for cover on high-value vehicles.",
  },
  {
    id: "santam-car",
    ...INDICATIVE_2026_META,
    provider: "Santam",
    plan: "Car Comprehensive",
    product: "car",
    ratePerMille: 24,
    minMonthlyZar: 200,
    excessZar: 2000,
    over60SurchargePct: 10,
    highlight: "Lowest car excess at R2 000.",
    finePrintCatch:
      "Highest premium in this group. Cover limits apply to accessories and aftermarket fittings.",
  },
  {
    id: "naked-car",
    ...INDICATIVE_2026_META,
    provider: "Naked",
    plan: "Car Essentials",
    product: "car",
    ratePerMille: 17,
    minMonthlyZar: 150,
    excessZar: 3500,
    over60SurchargePct: 5,
    highlight: "Lowest car rate at R17.00 per R1 000 of vehicle value a year.",
    finePrintCatch: "Highest excess of R3 500. Cover is third-party-plus for some vehicle values.",
  },
  {
    id: "outsurance-home",
    ...INDICATIVE_2026_META,
    provider: "OUTsurance",
    plan: "Home Building",
    product: "building",
    ratePerMille: 2.4,
    minMonthlyZar: 120,
    excessZar: 1500,
    over60SurchargePct: 0,
    highlight: "R2.40 per R1 000 of building value a year, the lowest home rate.",
    finePrintCatch: "Building must be rebuilt to the sum insured. Underinsurance reduces payouts.",
  },
  {
    id: "king-price-home",
    ...INDICATIVE_2026_META,
    provider: "King Price",
    plan: "Home Building",
    product: "building",
    ratePerMille: 2.8,
    minMonthlyZar: 110,
    excessZar: 2000,
    over60SurchargePct: 0,
    highlight: "R2.80 per R1 000 of building value a year.",
    finePrintCatch: "Security discounts require a compliant alarm and armed response.",
  },
  {
    id: "santam-home",
    ...INDICATIVE_2026_META,
    provider: "Santam",
    plan: "Home Building",
    product: "building",
    ratePerMille: 3,
    minMonthlyZar: 130,
    excessZar: 1200,
    over60SurchargePct: 0,
    highlight: "Lowest excess for building claims.",
    finePrintCatch: "Highest rate in this group. Subsidence cover may be limited in older suburbs.",
  },
];

export const INSURANCE_PLANS: InsurancePlan[] = [
  ...VEHICLE_AND_HOME_PLANS,
  ...PERSONAL_INSURANCE_PLANS,
];
