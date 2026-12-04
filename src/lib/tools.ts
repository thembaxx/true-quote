import { tool } from "ai";
import { z } from "zod";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { searchMedical, outOfPocket, annualShortfall } from "@/lib/engine/medical";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchCredit } from "@/lib/engine/credit";

const PLAN_IDS = MEDICAL_PLANS.map((p) => p.id) as [string, ...string[]];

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
  product: z.enum(["car", "building", "contents", "life"]).describe("Insurance product type"),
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

export const tools = {
  searchMedicalPlans,
  searchInsuranceQuotes,
  calculateCreditOptions,
  simulateOutOfPocket,
};
