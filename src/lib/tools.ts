import { tool } from "ai";
import { z } from "zod";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { searchMedical, outOfPocket, annualShortfall, searchMedicalYear } from "@/lib/engine/medical";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchCredit } from "@/lib/engine/credit";
import { householdTotal } from "@/lib/engine/household";

const PLAN_IDS = MEDICAL_PLANS.map((p) => p.id) as [string, ...string[]];

const INSURANCE_PRODUCTS = ["car", "building", "contents", "life"] as const;

const medicalSchema = z.object({
  mainMemberAge: z.number().int().min(18).max(100).describe("Age of the main member in years"),
  children: z.number().int().min(0).max(10).describe("Number of child dependants"),
  maxMonthlyBudgetZar: z
    .number()
    .min(0)
    .optional()
    .describe("Optional monthly premium ceiling in ZAR"),
});

const insuranceSchema = z.object({
  product: z.enum(INSURANCE_PRODUCTS).describe("Insurance product type"),
  sumInsuredZar: z
    .number()
    .min(1000)
    .max(100_000_000)
    .describe("Sum insured (car value, rebuild cost, contents value or life cover) in ZAR"),
  ageYears: z.number().int().min(18).max(100).describe("Age of the policyholder"),
  maxMonthlyBudgetZar: z.number().min(0).optional().describe("Optional monthly budget ceiling in ZAR"),
});

const creditSchema = z.object({
  principalZar: z.number().min(1000).max(500000).describe("Loan amount in ZAR"),
  termMonths: z.number().int().min(6).max(72).describe("Repayment term in months"),
  monthlyBudgetZar: z.number().min(0).optional().describe("Optional monthly budget ceiling in ZAR"),
});

const simulateSchema = z.object({
  planId: z.enum(PLAN_IDS).describe("Medical plan id from searchMedicalPlans results"),
  scenario: z
    .enum(["gp_visit", "specialist", "day_surgery", "hospital_admission", "chronic_medication"])
    .describe("Healthcare scenario to simulate"),
});

const yearSchema = z.object({
  mainMemberAge: z.number().int().min(18).max(100).describe("Age of the main member in years"),
  children: z.number().int().min(0).max(10).describe("Number of child dependants"),
  maxMonthlyBudgetZar: z
    .number()
    .min(0)
    .optional()
    .describe("Optional monthly premium ceiling in ZAR"),
  gpVisitsPerYear: z.number().int().min(0).max(24).optional().describe("GP visits in a year, default 4"),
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
});

const householdSchema = z.object({
  mainMemberAge: z.number().int().min(18).max(100).describe("Age of the main member in years"),
  children: z.number().int().min(0).max(10).describe("Number of child dependants"),
  monthlyBudgetZar: z
    .number()
    .min(0)
    .max(1_000_000)
    .describe("What the household can spend in total each month, in ZAR"),
  gpVisitsPerYear: z.number().int().min(0).max(24).optional().describe("GP visits in a year, default 4"),
  specialistVisitsPerYear: z
    .number()
    .int()
    .min(0)
    .max(12)
    .optional()
    .describe("Specialist visits in a year, default 2"),
  chronicMonthlyZar: z.number().min(0).max(100_000).optional().describe("Monthly chronic medication spend in ZAR"),
  insurance: z
    .object({
      product: z.enum(INSURANCE_PRODUCTS).describe("Insurance product type"),
      sumInsuredZar: z.number().min(1000).max(100_000_000).describe("Sum insured in ZAR"),
      ageYears: z.number().int().min(18).max(100).describe("Age of the policyholder"),
    })
    .optional()
    .describe("Include insurance in the total when the household carries a short-term or life policy"),
  loan: z
    .object({
      principalZar: z.number().min(1000).max(500000).describe("Loan amount in ZAR"),
      termMonths: z.number().int().min(6).max(72).describe("Repayment term in months"),
    })
    .optional()
    .describe("Include a personal loan in the total when the household is borrowing"),
});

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
  simulateOutOfPocket,
  planMedicalYear,
  planHousehold,
};
