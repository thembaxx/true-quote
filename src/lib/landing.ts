import { searchMedical } from "@/lib/engine/medical";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchCredit } from "@/lib/engine/credit";
import { formatZar } from "@/lib/engine/money";

export interface PreviewThread {
  id: "medical" | "car" | "credit";
  tab: string;
  prompt: string;
  user: string;
  assistant: string;
  provider: string;
  name: string;
  price: string;
  unit: string;
  detail: string;
  catchLine: string;
  trace: string;
}

const medical = searchMedical({
  mainMemberAge: 40,
  children: 2,
  maxMonthlyBudgetZar: 3_500,
}).options;

const bonitas = medical.find((option) => option.planId === "bonitas-bonstart-plus");
if (!bonitas) throw new Error("Preview needs the Bonitas BonStart Plus rate row.");

const car = searchInsurance({
  product: "car",
  sumInsuredZar: 380_000,
  ageYears: 31,
  maxMonthlyBudgetZar: 900,
}).quotes;

const naked = car.find((quote) => quote.planId === "naked-car");
if (!naked) throw new Error("Preview needs the Naked Car Essentials rate row.");

const credit = searchCredit({ principalZar: 50_000, termMonths: 36 }).options;
const nedbank = credit.find((option) => option.offerId === "nedbank-personal-loan");
if (!nedbank) throw new Error("Preview needs the Nedbank personal loan row.");

export const PREVIEW_THREADS: PreviewThread[] = [
  {
    id: "medical",
    tab: "Medical aid",
    prompt: "Compare medical aid for a 40-year-old with two children. Budget R3 500 a month.",
    user: "Medical aid for me and two kids. Around R3 500 a month.",
    assistant:
      "Three plans fit. Bonitas sits in the middle, and the catch is worth reading before the price sells you.",
    provider: bonitas.scheme,
    name: bonitas.plan,
    price: formatZar(bonitas.monthlyPremiumZar),
    unit: "/ month",
    detail: "Main member 40, two children",
    catchLine: "No day-to-day benefit. GP and specialist visits are paid by you, not the plan.",
    trace: "Premium re-derived from 1 adult rate and 2 child rates",
  },
  {
    id: "car",
    tab: "Car cover",
    prompt: "Compare car insurance for a R380 000 car in Cape Town. I am 31.",
    user: "Insure a R380 000 car. I'm 31 in Cape Town.",
    assistant:
      "Naked is the cheapest of the four by R63 a month. The excess is R1 500 higher than Santam's, so cheaper is not automatically better.",
    provider: naked.provider,
    name: naked.plan,
    price: formatZar(naked.monthlyPremiumZar),
    unit: "/ month",
    detail: "R380 000 sum insured, driver aged 31",
    catchLine: "R3 500 excess on every claim. Tracking may be required on high-value vehicles.",
    trace: "Premium and excess re-derived from the car rate table",
  },
  {
    id: "credit",
    tab: "Personal loan",
    prompt: "Compare a R50 000 personal loan over 36 months. What is the real cost?",
    user: "R50 000 over 36 months. What does it really cost?",
    assistant:
      "Nedbank has the lowest cost of credit. The instalment is not the whole story: the initiation fee and credit life sit on top.",
    provider: nedbank.lender,
    name: nedbank.product,
    price: formatZar(nedbank.monthlyTotalZar),
    unit: "/ month",
    detail: "R50 000 over 36 months",
    catchLine:
      "Cost of credit " + formatZar(nedbank.totalCostZar) + " including the " + formatZar(nedbank.initiationFeeZar) + " initiation fee. Credit life is optional.",
    trace: "Instalment, fees and credit life re-derived from the loan rate table",
  },
];

export interface Proof {
  price: string;
  provider: string;
  plan: string;
  detail: string;
  catchLine: string;
  rows: { label: string; value: string }[];
  source: string;
  checked: string;
}

export const PROOF: Proof = {
  price: formatZar(bonitas.monthlyPremiumZar),
  provider: bonitas.scheme,
  plan: bonitas.plan,
  detail: "Main member 40, two children",
  catchLine: bonitas.finePrintCatch,
  rows: [
    { label: "Adult premium, 35-54", value: formatZar(2_040) },
    { label: "Child premium × 2", value: formatZar(1_220) },
    { label: "Monthly total", value: formatZar(bonitas.monthlyPremiumZar) },
  ],
  source: "bonitas-bonstart-plus",
  checked: "Re-derived from the rate row",
};

export const PROVIDERS = [
  "Bonitas",
  "Discovery Health",
  "Momentum Health",
  "Medihelp",
  "Bestmed",
  "OUTsurance",
  "King Price",
  "Santam",
  "Naked",
  "Capitec",
  "TymeBank",
  "Nedbank",
  "FNB",
] as const;

export const CATEGORY_PROMPTS = {
  medical: "Compare medical aid for a 40-year-old with two children. Budget R3 500 a month.",
  car: "Compare car insurance for a R380 000 car in Cape Town. I am 31.",
  credit: "Compare a R50 000 personal loan over 36 months. What is the real cost?",
  household: "Plan our household year on R9 000 a month. Two adults, two children, a R380 000 car and a R50 000 loan.",
} as const;
