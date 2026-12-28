import type { RateCardMeta } from "./rate-card";

// Guardrails on the modelled charges. Never infer a customer fee from a ceiling.
export const NCA_INITIATION_CAP_ZAR = 1207.5;
export const NCA_SERVICE_FEE_CAP_ZAR = 69;

export interface CreditOffer extends RateCardMeta {
  id: string;
  lender: string;
  product: string;
  /** Published upper endpoint used for a fixed-rate, pre-insurance comparison. */
  annualRatePct: number;
  minAnnualRatePct: number;
  initiationFeeZar: number;
  serviceFeeZar: number;
  minPrincipalZar: number;
  maxPrincipalZar: number;
  minTermMonths: number;
  maxTermMonths: number;
  /** Where ranges are published only for paired example amounts and terms. */
  examples?: readonly (readonly [number, number])[];
  highlight: string;
  finePrintCatch: string;
}

export const CREDIT_OFFERS: CreditOffer[] = [
  {
    id: "capitec-personal-loan",
    lender: "Capitec",
    product: "Personal loan scenario",
    effectiveFrom: "2026-09-24",
    reviewedOn: "2026-12-28",
    rateCardVersion: "Capitec term loan examples, September 2026",
    sourceUrl: "https://www.capitecbank.co.za/personal/credit/rates-and-fees/",
    minAnnualRatePct: 12.75,
    annualRatePct: 28.25,
    initiationFeeZar: 1207.5,
    serviceFeeZar: 69,
    minPrincipalZar: 25000,
    maxPrincipalZar: 100000,
    minTermMonths: 12,
    maxTermMonths: 48,
    examples: [
      [25000, 12],
      [50000, 24],
      [100000, 48],
    ],
    highlight: "Published examples with the same rate band only.",
    finePrintCatch:
      "Before credit life. Uses the upper end of the 12.75% to 28.25% example range and an upfront fee. Your assessed terms will differ.",
  },
  {
    id: "nedbank-personal-loan",
    lender: "Nedbank",
    product: "Personal loan scenario",
    effectiveFrom: "2026-12-28",
    reviewedOn: "2026-12-28",
    rateCardVersion: "Nedbank loan calculator range and example fees, checked December 2026",
    sourceUrl: "https://personal.nedbank.co.za/borrow/personal-loans.html",
    minAnnualRatePct: 10.75,
    annualRatePct: 28.25,
    initiationFeeZar: 1207.5,
    serviceFeeZar: 69,
    // Model floor for the published example fee, not the lender minimum.
    minPrincipalZar: 10000,
    maxPrincipalZar: 400000,
    minTermMonths: 6,
    maxTermMonths: 84,
    highlight: "Fixed-rate calculation using the upper calculator setting.",
    finePrintCatch:
      "Before credit life. Uses the upper end of Nedbank’s 10.75% to 28.25% calculator range and example fees paid upfront and monthly. Confirm your quote.",
  },
  {
    id: "fnb-personal-loan",
    lender: "FNB",
    product: "Personal loan scenario",
    effectiveFrom: "2026-12-28",
    reviewedOn: "2026-12-28",
    rateCardVersion: "FNB long-term loan rate band and example fees, checked December 2026",
    sourceUrl: "https://www.fnb.co.za/loans/personal-loan.html",
    minAnnualRatePct: 15.15,
    annualRatePct: 28.25,
    initiationFeeZar: 1207.5,
    serviceFeeZar: 69,
    minPrincipalZar: 10000,
    maxPrincipalZar: 450000,
    minTermMonths: 7,
    maxTermMonths: 66,
    highlight: "Long-term comparison with no January payment break.",
    finePrintCatch:
      "Before credit life. Uses the upper end of FNB’s 15.15% to 28.25% range and example fees. No payment breaks or top-up discounts.",
  },
];

export function supportsLoan(offer: CreditOffer, principal: number, months: number) {
  return (
    principal >= offer.minPrincipalZar &&
    principal <= offer.maxPrincipalZar &&
    months >= offer.minTermMonths &&
    months <= offer.maxTermMonths &&
    (!offer.examples ||
      offer.examples.some(([amount, term]) => principal === amount && term === months))
  );
}
