import { tool } from "ai";
import { z } from "zod";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import {
  searchMedical,
  outOfPocket,
  annualShortfall,
  searchMedicalYear,
} from "@/lib/engine/medical";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchCredit } from "@/lib/engine/credit";
import {
  searchCreditCard,
  searchCreditCards as searchCardsByLimit,
} from "@/lib/engine/credit-card";
import { searchHomeLoan } from "@/lib/engine/home-loan";
import { householdTotal } from "@/lib/engine/household";
import {
  INSURANCE_PRODUCTS,
  PLAN_IDS,
  childAgesRefinement,
  creditCardLimitSearchSchema,
  creditCardSearchSchema,
  creditSearchSchema,
  homeLoanSearchSchema,
  insuranceSearchSchema,
  medicalMemberFields,
  medicalSearchSchema,
} from "@/lib/inputs";

// The decision endpoint re-derives quotes from these same schemas, so the tool
// inputs and the lock check cannot drift apart.
const medicalSchema = medicalSearchSchema;
const insuranceSchema = insuranceSearchSchema;
const creditSchema = creditSearchSchema;

const simulateSchema = z.object({
  planId: z.enum(PLAN_IDS).describe("Medical plan id from searchMedicalPlans results"),
  scenario: z
    .enum(["gp_visit", "specialist", "day_surgery", "hospital_admission", "chronic_medication"])
    .describe("Healthcare scenario to simulate"),
});

const yearSchema = z
  .object({
    ...medicalMemberFields,
    maxMonthlyBudgetZar: z
      .number()
      .min(0)
      .optional()
      .describe("Optional monthly premium ceiling in ZAR"),
    gpVisitsPerYear: z
      .number()
      .int()
      .min(0)
      .max(24)
      .optional()
      .describe("GP visits in a year, default 4"),
    specialistVisitsPerYear: z
      .number()
      .int()
      .min(0)
      .max(12)
      .optional()
      .describe("Specialist visits in a year, default 2"),
    chronicMonthlyZar: z
      .number()
      .min(0)
      .max(100_000)
      .optional()
      .describe("What the household spends on chronic medication each month, in ZAR"),
    admissionsPerYear: z
      .number()
      .int()
      .min(0)
      .max(5)
      .optional()
      .describe(
        "Hospital admissions expected in a year, default 0: admissions stay out of the annual total unless the person states an expectation",
      ),
    providers: z
      .array(z.string().min(1).max(60))
      .max(10)
      .optional()
      .describe("Only these schemes, when the person names them"),
    tiers: z
      .array(z.enum(["hospital-only", "saver", "comprehensive"]))
      .max(3)
      .optional()
      .describe("Only these plan tiers, when the person asks for a tier"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .describe(
        "At most this many options, cheapest annual total first; omit to return every match",
      ),
  })
  .superRefine(childAgesRefinement);

const householdSchema = z
  .object({
    ...medicalMemberFields,
    monthlyBudgetZar: z
      .number()
      .min(0)
      .max(1_000_000)
      .describe("What the household can spend in total each month, in ZAR"),
    gpVisitsPerYear: z
      .number()
      .int()
      .min(0)
      .max(24)
      .optional()
      .describe("GP visits in a year, default 4"),
    specialistVisitsPerYear: z
      .number()
      .int()
      .min(0)
      .max(12)
      .optional()
      .describe("Specialist visits in a year, default 2"),
    chronicMonthlyZar: z
      .number()
      .min(0)
      .max(100_000)
      .optional()
      .describe("Monthly chronic medication spend in ZAR"),
    admissionsPerYear: z
      .number()
      .int()
      .min(0)
      .max(5)
      .optional()
      .describe(
        "Hospital admissions expected in a year, default 0: admissions stay out of the annual total unless the person states an expectation",
      ),
    insurance: z
      .object({
        product: z.enum(INSURANCE_PRODUCTS).describe("Insurance product type"),
        sumInsuredZar: z.number().min(1000).max(100_000_000).describe("Sum insured in ZAR"),
        ageYears: z.number().int().min(18).max(100).describe("Age of the policyholder"),
      })
      .optional()
      .describe(
        "Include insurance in the total when the household carries a short-term or life policy",
      ),
    loan: z
      .object({
        principalZar: z.number().min(1000).max(500000).describe("Loan amount in ZAR"),
        termMonths: z.number().int().min(6).max(72).describe("Repayment term in months"),
      })
      .optional()
      .describe("Include a personal loan in the total when the household is borrowing"),
  })
  .superRefine(childAgesRefinement);

export const searchMedicalPlans = tool({
  description:
    "Compare South African medical aid plans for a household. Returns indicative monthly premiums, sorted cheapest first.",
  inputSchema: medicalSchema,
  execute: async (input) => ({ inputs: input, ...searchMedical(input) }),
});

export const searchInsuranceQuotes = tool({
  description:
    "Get indicative short-term (car, building, contents) or term life insurance quotes, sorted cheapest first.",
  inputSchema: insuranceSchema,
  execute: async (input) => ({ inputs: input, ...searchInsurance(input) }),
});

export const calculateCreditOptions = tool({
  description:
    "Calculate personal loan options for an amount and term, including NCA-capped fees, credit life and total cost.",
  inputSchema: creditSchema,
  execute: async (input) => ({ inputs: input, ...searchCredit(input) }),
});

export const searchCreditCards = tool({
  description:
    "Find credit cards that can offer a wanted credit limit, from the banks in this dataset: account fee a month, interest rate a year and the limit range, cheapest account fee first. This is opening a card at that limit, never settling a balance.",
  inputSchema: creditCardLimitSearchSchema,
  execute: async (input) => ({ inputs: input, ...searchCardsByLimit(input) }),
});

export const calculateCreditCardOptions = tool({
  description:
    "Price settling an outstanding credit card balance at a fixed monthly payment: months to settle, total cost and the balance over time. This is revolving card credit, never a personal loan.",
  inputSchema: creditCardSearchSchema,
  execute: async (input) => ({ inputs: input, ...searchCreditCard(input) }),
});

export const calculateHomeLoanOptions = tool({
  description:
    "Calculate home loan (bond) options for a property loan amount and long term, including total cost and the balance over time. Registration and transfer costs are not in these figures.",
  inputSchema: homeLoanSearchSchema,
  execute: async (input) => ({ inputs: input, ...searchHomeLoan(input) }),
});

export const simulateOutOfPocket = tool({
  description:
    "Simulate what a chosen medical plan pays and the out-of-pocket amount for one healthcare scenario.",
  inputSchema: simulateSchema,
  execute: async ({ planId, scenario }) => {
    const plan = MEDICAL_PLANS.find((p) => p.id === planId);
    if (!plan) return { error: `Unknown planId: ${planId}` };
    const result = outOfPocket(plan, scenario);
    return {
      ...result,
      coPaymentZar: result.outOfPocketZar,
      annualShortfallZar: annualShortfall(plan),
      caveat: "Simulation uses typical benchmark costs, not a quote for your specific treatment.",
    };
  },
});

export const planMedicalYear = tool({
  description:
    "Price every medical plan over twelve months: annual premiums, the expected out-of-pocket gap for a year of care, and the annual total, sorted cheapest annual total first.",
  inputSchema: yearSchema,
  execute: async (input) => ({ inputs: input, ...searchMedicalYear(input) }),
});

export const planHousehold = tool({
  description:
    "Total what a household would pay each month and over a year across medical aid, insurance and a personal loan in one answer. Returns the cheapest option in every requested category, the combined totals and the budget gap.",
  inputSchema: householdSchema,
  execute: async (input) => ({ inputs: input, ...householdTotal(input) }),
});

export const tools = {
  searchMedicalPlans,
  searchInsuranceQuotes,
  calculateCreditOptions,
  calculateCreditCardOptions,
  searchCreditCards,
  calculateHomeLoanOptions,
  simulateOutOfPocket,
  planMedicalYear,
  planHousehold,
};
