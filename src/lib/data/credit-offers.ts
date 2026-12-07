/**
 * Indicative South African personal loan dataset.
 * Rates are illustrative. Real offers depend on an NCA affordability assessment.
 */

/** NCA maximum initiation fee (incl. VAT) for a credit agreement, 2025 cap. */
export const NCA_INITIATION_CAP_ZAR = 1207.5;
/** NCA maximum monthly service fee (incl. VAT), 2025 cap. */
export const NCA_SERVICE_FEE_CAP_ZAR = 69;
/** Flat approximation of credit life premium, as a % of principal per month. */
export const CREDIT_LIFE_MONTHLY_PCT = 0.06;

export interface CreditOffer {
  id: string;
  lender: string;
  product: string;
  /** Nominal annual interest rate, % p.a. */
  annualRatePct: number;
  /** Lender-quoted initiation fee before the NCA cap is applied. */
  initiationFeeZar: number;
  /** Lender-quoted monthly service fee before the NCA cap is applied. */
  serviceFeeZar: number;
  minPrincipalZar: number;
  maxPrincipalZar: number;
  maxTermMonths: number;
  highlight: string;
  finePrintCatch: string;
}

export const CREDIT_OFFERS: CreditOffer[] = [
  {
    id: "capitec-personal-loan",
    lender: "Capitec",
    product: "Personal Loan",
    annualRatePct: 21.5,
    initiationFeeZar: 1207.5,
    serviceFeeZar: 69,
    minPrincipalZar: 1000,
    maxPrincipalZar: 50000,
    maxTermMonths: 60,
    highlight: "Loans from R1 000 to R50 000 over up to 60 months.",
    finePrintCatch:
      "Rate depends on your credit profile. Smaller loans carry the full initiation fee.",
  },
  {
    id: "tyme-personal-loan",
    lender: "TymeBank",
    product: "Personal Loan",
    annualRatePct: 22,
    initiationFeeZar: 1207.5,
    serviceFeeZar: 69,
    minPrincipalZar: 2000,
    maxPrincipalZar: 100000,
    maxTermMonths: 72,
    highlight: "Loans from R2 000 to R100 000 over up to 72 months.",
    finePrintCatch: "A longer term lowers the instalment but increases total interest paid.",
  },
  {
    id: "nedbank-personal-loan",
    lender: "Nedbank",
    product: "Personal Loan",
    annualRatePct: 18.75,
    initiationFeeZar: 1207.5,
    serviceFeeZar: 69,
    minPrincipalZar: 5000,
    maxPrincipalZar: 300000,
    maxTermMonths: 72,
    highlight: "Lowest annual rate in this group at 18.75%.",
    finePrintCatch: "Credit life insurance is added to the monthly repayment and is optional.",
  },
  {
    id: "fnb-personal-loan",
    lender: "FNB",
    product: "Personal Loan",
    annualRatePct: 19.25,
    initiationFeeZar: 1150,
    serviceFeeZar: 69,
    minPrincipalZar: 5000,
    maxPrincipalZar: 250000,
    maxTermMonths: 72,
    highlight: "Lowest initiation fee in this group at R1 150.",
    finePrintCatch: "Rate is subject to affordability. Loans under R5 000 are not offered.",
  },
];
