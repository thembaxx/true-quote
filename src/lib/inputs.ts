import { z } from "zod";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";

export const PLAN_IDS = MEDICAL_PLANS.map((plan) => plan.id) as [string, ...string[]];

export const INSURANCE_PRODUCTS = ["car", "building", "contents", "life"] as const;

// The search inputs are shared between the model tools and the decision endpoint,
// which re-derives a quote from the same rate tables before it lets one be locked.

export const medicalSearchSchema = z.object({
  mainMemberAge: z.number().int().min(18).max(100).describe("Age of the main member in years"),
  children: z.number().int().min(0).max(10).describe("Number of child dependants"),
  maxMonthlyBudgetZar: z
    .number()
    .min(0)
    .optional()
    .describe("Optional monthly premium ceiling in ZAR"),
});

export const insuranceSearchSchema = z.object({
  product: z.enum(INSURANCE_PRODUCTS).describe("Insurance product type"),
  sumInsuredZar: z
    .number()
    .min(1000)
    .max(100_000_000)
    .describe("Sum insured (car value, rebuild cost, contents value or life cover) in ZAR"),
  ageYears: z.number().int().min(18).max(100).describe("Age of the policyholder"),
  maxMonthlyBudgetZar: z.number().min(0).optional().describe("Optional monthly budget ceiling in ZAR"),
});

export const creditSearchSchema = z.object({
  principalZar: z.number().min(1000).max(500000).describe("Loan amount in ZAR"),
  termMonths: z.number().int().min(6).max(72).describe("Repayment term in months"),
  monthlyBudgetZar: z.number().min(0).optional().describe("Optional monthly budget ceiling in ZAR"),
});

export type MedicalSearchInput = z.infer<typeof medicalSearchSchema>;
export type InsuranceSearchInput = z.infer<typeof insuranceSearchSchema>;
export type CreditSearchInput = z.infer<typeof creditSearchSchema>;
