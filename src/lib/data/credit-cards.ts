import type { RateCardMeta } from "./rate-card";
import { INDICATIVE_2026_META } from "./rate-card";

/**
 * Indicative South African credit card dataset. Rates and fees are
 * illustrative midpoints from the Dec 2026 revalidation; there is no
 * published rate card behind them, so `sourceUrl` stays null. The same rows
 * serve two asks: opening a card at a wanted limit (fee and rate a year,
 * nothing spent modelled) and settling an outstanding balance by paying a
 * fixed amount a month until it settles, fee and interest included.
 */
export interface CreditCardOffer extends RateCardMeta {
  id: string;
  issuer: string;
  product: string;
  /** Nominal annual interest rate on an outstanding balance, % a year. */
  annualRatePct: number;
  /** Monthly account fee in ZAR. */
  monthlyFeeZar: number;
  minLimitZar: number;
  maxLimitZar: number;
  highlight: string;
  finePrintCatch: string;
}

export const CREDIT_CARD_OFFERS: CreditCardOffer[] = [
  {
    id: "fnb-credit-card",
    ...INDICATIVE_2026_META,
    issuer: "FNB",
    product: "Credit Card",
    annualRatePct: 21,
    monthlyFeeZar: 75,
    minLimitZar: 3000,
    maxLimitZar: 150000,
    highlight: "Limits up to R150 000.",
    finePrintCatch:
      "Interest is charged on the outstanding balance. Paying only the minimum stretches the debt for years.",
  },
  {
    id: "nedbank-credit-card",
    ...INDICATIVE_2026_META,
    issuer: "Nedbank",
    product: "Credit Card",
    annualRatePct: 22.5,
    monthlyFeeZar: 45,
    minLimitZar: 2000,
    maxLimitZar: 100000,
    highlight: "Monthly fee of R45.",
    finePrintCatch:
      "Cash advances attract interest from the day of withdrawal, with no interest-free period.",
  },
  {
    id: "capitec-credit-card",
    ...INDICATIVE_2026_META,
    issuer: "Capitec",
    product: "Credit Card",
    annualRatePct: 19.5,
    monthlyFeeZar: 60,
    minLimitZar: 1000,
    maxLimitZar: 80000,
    highlight: "Annual rate of 19.5%.",
    finePrintCatch:
      "The limit is assessed on affordability. Interest applies to the full outstanding balance.",
  },
];
