import type { RateCardMeta } from "./rate-card";

/** Missing terms stay missing. Monthly fees exclude optional rewards. */
export interface CreditCardOffer extends RateCardMeta {
  id: string;
  issuer: string;
  product: string;
  monthlyFeeZar: number;
  feeFrom?: boolean;
  initiationFeeZar?: number;
  initiationUpToZar?: number;
  minAnnualRatePct?: number;
  maxAnnualRatePct?: number;
  maxLimitZar?: number;
  limitSourceUrl?: string;
  highlight: string;
  finePrintCatch: string;
}

export const CREDIT_CARD_OFFERS: CreditCardOffer[] = [
  {
    id: "capitec-credit-card",
    issuer: "Capitec",
    product: "Credit Card",
    effectiveFrom: "2026-09-24",
    reviewedOn: "2026-12-28",
    rateCardVersion: "Capitec credit card rates and fees, September 2026",
    sourceUrl: "https://www.capitecbank.co.za/personal/credit/rates-and-fees/",
    limitSourceUrl: "https://www.capitecbank.co.za/personal/credit/credit-card/",
    monthlyFeeZar: 50,
    initiationFeeZar: 100,
    maxLimitZar: 500000,
    minAnnualRatePct: 10.75,
    maxAnnualRatePct: 21.25,
    highlight: "Monthly account fee plus a once-off opening fee.",
    finePrintCatch:
      "R100 to open. Interest ranges from 10.75% to 21.25% a year. Your rate and limit depend on assessment.",
  },
  {
    id: "fnb-credit-card",
    issuer: "FNB",
    product: "Aspire Credit Card",
    effectiveFrom: "2026-12-28",
    reviewedOn: "2026-12-28",
    rateCardVersion: "FNB Aspire product page, checked December 2026",
    sourceUrl: "https://www.fnb.co.za/for-you/borrow/credit-cards/aspire.html",
    monthlyFeeZar: 65,
    initiationUpToZar: 210,
    highlight: "Aspire standalone monthly account fee.",
    finePrintCatch:
      "Up to R210 to open. FNB sets the interest rate and credit limit individually. Confirm the requested limit.",
  },
  {
    id: "nedbank-credit-card",
    issuer: "Nedbank",
    product: "Gold Credit Card",
    effectiveFrom: "2026-12-28",
    reviewedOn: "2026-12-28",
    rateCardVersion: "Nedbank Gold rates and fees, checked December 2026",
    sourceUrl: "https://personal.nedbank.co.za/bank/credit-cards/nedbank/gold.html",
    monthlyFeeZar: 42 + 23,
    feeFrom: true,
    highlight: "Maintenance plus the starting facility fee.",
    finePrintCatch:
      "From R65 monthly. R42 maintenance plus a facility fee from R23. Greenbacks costs extra. Confirm your rate, limit and opening cost.",
  },
];
