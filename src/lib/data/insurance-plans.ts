import type { RateCardMeta } from "./rate-card";
import type { InsuranceProductId } from "@/lib/products";

export type InsuranceProduct = InsuranceProductId;

export interface InsurancePlan extends RateCardMeta {
  id: string;
  provider: string;
  product: InsuranceProduct;
  plan: string;
  highlight: string;
  finePrintCatch: string;
  sourceUrl: string;
  // Inclusive whole-rand purchase price bands and monthly premium in rand.
  bands: readonly (readonly [number, number, number])[];
  excess: { kind: "fixed"; zar: number } | { kind: "percent"; byClaim: readonly number[] };
}

export const INSURANCE_PLANS: InsurancePlan[] = [
  {
    id: "ackermans-phone",
    provider: "Ackermans",
    product: "phone",
    plan: "Cellphone insurance",
    effectiveFrom: "2026-12-28",
    reviewedOn: "2026-12-28",
    rateCardVersion: "Ackermans cellphone insurance, checked 28 Dec 2026",
    sourceUrl: "https://www.ackermans.co.za/pages/cellphone-insurance",
    bands: [
      [0, 250, 12],
      [251, 500, 20],
      [501, 1000, 35],
      [1001, 2000, 55],
      [2001, 3500, 95],
      [3501, 5000, 143],
      [5001, 8000, 215],
    ],
    excess: { kind: "percent", byClaim: [10, 20, 30] },
    highlight: "Hollard cover for a new phone bought in an Ackermans store by an account holder.",
    finePrintCatch:
      "Ackermans account holders buying a new phone in store only. Voucher settlement. Damage excess after day 90 is 10%, then 20% and 30%. A 30% penalty applies in the first 90 days.",
  },
];
