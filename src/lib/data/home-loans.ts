import { publishedRateCardIsCurrent, type RateCardMeta } from "./rate-card";
import { formatZar } from "../engine/money";

// A dated comparison assumption, never the borrower's rate or a live feed.
const prime = {
  annualRatePct: 10.75,
  benchmarkDate: "2026-12-28",
  benchmarkUrl:
    "https://www.resbank.co.za/en/home/what-we-do/statistics/key-statistics/selected-historical-rates.pdf",
};

// Calculator bounds only. No lender eligibility or approval is implied.
const scope = {
  minPrincipalZar: 100000,
  maxPrincipalZar: 12000000,
  minTermMonths: 60,
  maxTermMonths: 360,
};

type Schedule = RateCardMeta & {
  id: string;
  lender: string;
  initiationFeeZar: number;
  monthlyFeeZar: number;
};

export type HomeLoanOffer = Schedule &
  typeof prime &
  typeof scope & {
    product: string;
    finePrintCatch: string;
    highlight: string;
  };

// New standard residential accounts for individuals. Exclude business tariffs.
const schedules: Schedule[] = [
  {
    id: "fnb-home-loan",
    lender: "FNB",
    effectiveFrom: "2026-07-01",
    reviewedOn: prime.benchmarkDate,
    rateCardVersion: "FNB Home Loans 2026/27, NCA fees, page 4",
    sourceUrl: "https://www.fnb.co.za/downloads/pricing-guides/FNB-Homeloans.pdf#page=4",
    monthlyFeeZar: 69,
    initiationFeeZar: 6037.5,
  },
  {
    id: "nedbank-home-loan",
    lender: "Nedbank",
    effectiveFrom: "2026-01-01",
    rateCardVersion: "Nedbank Home Loan Pricing Guide 2026, page 2",
    sourceUrl:
      "https://personal.nedbank.co.za/content/dam/nedbank/pdfs/home-loans-pricing-guide.pdf#page=2",
    monthlyFeeZar: 69,
    initiationFeeZar: 6037,
  },
  {
    id: "standard-bank-home-loan",
    lender: "Standard Bank",
    effectiveFrom: "2026-01-01",
    rateCardVersion: "Standard Bank Home Loans 2026, natural persons, page 5",
    sourceUrl:
      "https://www.standardbank.co.za/static_file/South%20Africa/PDF/Personal%20Pricing/2026/Home_Loans_Pricing_Guide_2026.pdf#page=5",
    monthlyFeeZar: 69,
    initiationFeeZar: 6037.5,
  },
];

// Both Standard Bank editions publish identical charges. Keep the cited
// edition aligned with the pricing date even across a long-running deployment.
function edition(row: Schedule, now: Date): Schedule {
  if (row.id !== "standard-bank-home-loan" || now.getUTCFullYear() < 2027) return row;
  return {
    ...row,
    effectiveFrom: "2027-01-01",
    rateCardVersion: "Standard Bank Home Loans 2027, natural persons, page 3",
    sourceUrl:
      "https://www.standardbank.co.za/static_file/South%20Africa/PDF/Personal%20Pricing/2027/Home_Loans_Pricing_Guide_2027.pdf#page=3",
  };
}

const primeDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
}).format(new Date(prime.benchmarkDate));
function rowsFor(now: Date): HomeLoanOffer[] {
  return schedules
    .map((row) => edition(row, now))
    .map((row) => ({
      ...row,
      ...prime,
      ...scope,
      rateCardVersion: row.rateCardVersion + " | SARB prime " + prime.benchmarkDate,
      product: "Home loan scenario",
      highlight: "Published account charges at a shared benchmark rate.",
      finePrintCatch:
        formatZar(row.initiationFeeZar) +
        " upfront and " +
        formatZar(row.monthlyFeeZar) +
        " monthly. Excludes registration, transfer and insurance. Uses SARB prime of " +
        prime.annualRatePct +
        "% as at " +
        primeDate +
        ". Your rate may differ.",
    }));
}

// Retain every schedule for audit. Only unexpired rows may enter calculations.
export const HOME_LOAN_OFFERS = rowsFor(new Date());
export function currentHomeLoans(now = new Date()) {
  return rowsFor(now).filter((row) => publishedRateCardIsCurrent(row, now));
}
