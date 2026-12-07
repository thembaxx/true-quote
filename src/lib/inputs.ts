import { z } from "zod";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";

export const PLAN_IDS = MEDICAL_PLANS.map((plan) => plan.id) as [string, ...string[]];

export const INSURANCE_PRODUCTS = ["car", "building", "contents", "life"] as const;

// The search inputs are shared between the model tools and the decision endpoint,
// which re-derives a quote from the same rate tables before it lets one be locked.

/**
 * The household fields shared by the medical search, the yearly plan and the household
 * total. `mainMemberAge` and `children` are required. Ages for extra adults and children
 * are optional, because a stepper may know only the count.
 */
export const medicalMemberFields = {
  mainMemberAge: z.number().int().min(18).max(100).describe("Age of the main member in years"),
  children: z.number().int().min(0).max(10).describe("Number of child dependants"),
  adults: z
    .number()
    .int()
    .min(1)
    .max(6)
    .optional()
    .describe("Total adults on the policy, including the main member"),
  additionalAdultAges: z
    .array(z.number().int().min(18).max(100))
    .max(5)
    .optional()
    .describe("Ages of the adults after the main member, one per additional adult"),
  childAges: z
    .array(z.number().int().min(0).max(24))
    .max(10)
    .optional()
    .describe("Ages of the child dependants, one per child"),
};

export interface MedicalMemberInput {
  mainMemberAge: number;
  children: number;
  adults?: number;
  additionalAdultAges?: number[];
  childAges?: number[];
}

/**
 * Cross-field rule: when a count and its ages are both sent they must agree, so a card
 * never shows a household the engine did not price.
 */
export function validateMedicalMembers(
  value: MedicalMemberInput,
  ctx: z.core.$RefinementCtx,
): void {
  if (
    value.adults !== undefined &&
    value.additionalAdultAges !== undefined &&
    value.additionalAdultAges.length !== value.adults - 1
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["additionalAdultAges"],
      message: `Expected ${value.adults - 1} additional adult age(s) for ${value.adults} adult(s).`,
    });
  }
  if (value.childAges !== undefined && value.childAges.length !== value.children) {
    ctx.addIssue({
      code: "custom",
      path: ["childAges"],
      message: `Expected ${value.children} child age(s) for ${value.children} child dependant(s).`,
    });
  }
}

export const medicalSearchSchema = z
  .object({
    ...medicalMemberFields,
    maxMonthlyBudgetZar: z
      .number()
      .min(0)
      .optional()
      .describe("Optional monthly premium ceiling in ZAR"),
  })
  .superRefine(validateMedicalMembers);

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
