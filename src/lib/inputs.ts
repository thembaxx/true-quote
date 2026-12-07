import { z } from "zod";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";

export const PLAN_IDS = MEDICAL_PLANS.map((plan) => plan.id) as [string, ...string[]];

export const INSURANCE_PRODUCTS = ["car", "building", "contents", "life"] as const;

// The search inputs are shared between the model tools and the decision endpoint,
// which re-derives a quote from the same rate tables before it lets one be locked.

/**
 * The household fields shared by the medical search, the yearly plan and the household
 * total. Counts are what community rating allows to change a contribution; age is not
 * among them, because the Medical Schemes Act forbids age-based contributions.
 */
export const medicalMemberFields = {
  children: z.number().int().min(0).max(10).describe("Number of child dependants"),
  childAges: z
    .array(z.number().int().min(0).max(30))
    .max(10)
    .optional()
    .describe(
      "Ages of the child dependants, one per child. A dependant at or over the scheme's child age pays the adult rate.",
    ),
  adults: z
    .number()
    .int()
    .min(1)
    .max(6)
    .optional()
    .describe("Total adults on the policy, including the main member"),
  ageYears: z
    .number()
    .int()
    .min(18)
    .max(100)
    .optional()
    .describe(
      "Age of the principal member. Used only for the late-joiner penalty, never as a rate loading",
    ),
  creditableCoverYears: z
    .number()
    .int()
    .min(0)
    .max(60)
    .optional()
    .describe(
      "Years of prior South African medical scheme cover (cover before age 21 does not count). Used only for the late-joiner penalty",
    ),
};

export interface MedicalMemberInput {
  children: number;
  childAges?: number[];
  adults?: number;
  ageYears?: number;
  creditableCoverYears?: number;
}

export const medicalSearchSchema = z.object({
  ...medicalMemberFields,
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
  maxMonthlyBudgetZar: z
    .number()
    .min(0)
    .optional()
    .describe("Optional monthly budget ceiling in ZAR"),
});

export const creditSearchSchema = z.object({
  principalZar: z.number().min(1000).max(500000).describe("Loan amount in ZAR"),
  termMonths: z.number().int().min(6).max(72).describe("Repayment term in months"),
  monthlyBudgetZar: z.number().min(0).optional().describe("Optional monthly budget ceiling in ZAR"),
});
