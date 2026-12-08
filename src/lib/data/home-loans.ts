import type { RateCardMeta } from "./rate-card";
import { INDICATIVE_2026_META } from "./rate-card";

/**
 * Indicative South African home loan (bond) dataset. Rates are illustrative
 * prime-linked midpoints revalidated with the Dec 2026 indicative review;
 * there is no published rate card behind them, so `sourceUrl` stays null.
 * Bond registration, transfer duty and attorney costs are not in these
 * figures and are stated as such wherever a home loan is priced.
 */
export interface HomeLoanOffer extends RateCardMeta {
  id: string;
  lender: string;
  product: string;
  /** Nominal annual interest rate, % a year. */
  annualRatePct: number;
  /** Monthly account/service fee in ZAR. */
  monthlyFeeZar: number;
  minPrincipalZar: number;
  maxPrincipalZar: number;
  minTermMonths: number;
  maxTermMonths: number;
  highlight: string;
  finePrintCatch: string;
}

export const HOME_LOAN_OFFERS: HomeLoanOffer[] = [
  {
    id: "fnb-home-loan",
    ...INDICATIVE_2026_META,
    lender: "FNB",
    product: "Home Loan",
    annualRatePct: 11.5,
    monthlyFeeZar: 0,
    minPrincipalZar: 100000,
    maxPrincipalZar: 10000000,
    minTermMonths: 60,
    maxTermMonths: 360,
    highlight: "Terms up to 30 years on loans from R100 000.",
    finePrintCatch:
      "Rate is prime-linked and moves when prime moves. Bond registration and transfer costs are extra and not in this figure.",
  },
  {
    id: "nedbank-home-loan",
    ...INDICATIVE_2026_META,
    lender: "Nedbank",
    product: "Home Loan",
    annualRatePct: 11.25,
    monthlyFeeZar: 0,
    minPrincipalZar: 150000,
    maxPrincipalZar: 8000000,
    minTermMonths: 60,
    maxTermMonths: 360,
    highlight: "Lowest annual rate in this group at 11.25%.",
    finePrintCatch:
      "A deposit may be required. Bond registration and transfer costs are extra and not in this figure.",
  },
  {
    id: "absa-home-loan",
    ...INDICATIVE_2026_META,
    lender: "Absa",
    product: "Home Loan",
    annualRatePct: 11.75,
    monthlyFeeZar: 0,
    minPrincipalZar: 100000,
    maxPrincipalZar: 10000000,
    minTermMonths: 120,
    maxTermMonths: 300,
    highlight: "Long terms on larger bonds.",
    finePrintCatch:
      "Rate is prime-linked and the loan is secured over the property. Registration costs are extra.",
  },
  {
    id: "standard-bank-home-loan",
    ...INDICATIVE_2026_META,
    lender: "Standard Bank",
    product: "Home Loan",
    annualRatePct: 12,
    monthlyFeeZar: 0,
    minPrincipalZar: 200000,
    maxPrincipalZar: 12000000,
    minTermMonths: 60,
    maxTermMonths: 360,
    highlight: "Largest loan amounts in this group.",
    finePrintCatch:
      "Highest rate in this group. A credit assessment and a valuation of the property are required first.",
  },
];
