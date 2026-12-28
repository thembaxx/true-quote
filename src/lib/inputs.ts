import { terms, personalLoanLimitZar } from "./entry-values";
import "@/lib/zod-jitless";
import { z } from "zod";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { INSURANCE_PRODUCTS } from "@/lib/products";

export const PLAN_IDS = MEDICAL_PLANS.map((plan) => plan.id) as [string, ...string[]];

export { INSURANCE_PRODUCTS };

// The search inputs are shared between the model tools and the decision endpoint,
// which re-derives a quote from the same rate tables before it lets one be locked.

/**
 * The household fields shared by the medical search, the yearly plan and the household
 * total. Counts are what community rating allows to change a contribution; age is not
 * among them, because the Medical Schemes Act forbids age-based contributions.
 */
export const medicalMemberFields = {
  children: z
    .number()
    .int()
    .min(0)
    .max(10)
    .describe(
      "Number of child dependants stated by the user. Zero means explicitly no children. If unknown, ask for the count before calling.",
    ),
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

/**
 * Child ages, when given, must account for every child: a partial list
 * silently priced the missing children at the child rate forever, whatever
 * their real ages. No list at all stays valid (ages unknown, all children
 * at the child rate, as the intake card states when it does not ask).
 */
export const childAgesRefinement = (
  data: { children: number; childAges?: number[] },
  ctx: z.RefinementCtx,
): void => {
  if (data.childAges !== undefined && data.childAges.length !== data.children) {
    ctx.addIssue({
      code: "custom",
      path: ["childAges"],
      message: `childAges must list one age per child (${data.children} children, ${data.childAges.length} ages given), or be omitted entirely.`,
    });
  }
};

export const householdSchema = z
  .object({
    ...medicalMemberFields,
    suggestedBudget: z
      .literal(true)
      .optional()
      .describe("Only set by the server for an income-based budget suggestion"),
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

export const medicalSearchSchema = z
  .object({
    ...medicalMemberFields,
    maxMonthlyBudgetZar: z
      .number()
      .min(0)
      .optional()
      .describe("Optional monthly premium ceiling in ZAR"),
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
      .describe("At most this many options, cheapest first; omit to return every match"),
  })
  .superRefine(childAgesRefinement);

/**
 * Age moves every premium except phone cover's. Requiring it here (instead
 * of defaulting it in the engine) is what stops a 70-year-old being priced
 * as a 30-year-old by omission.
 */
export const insuranceAgeRefinement = (
  data: { product: string; ageYears?: number },
  ctx: z.RefinementCtx,
): void => {
  if (data.product !== "phone" && data.ageYears === undefined) {
    ctx.addIssue({
      code: "custom",
      path: ["ageYears"],
      message: "Age is required for this cover; only phone premiums do not depend on age.",
    });
  }
};

export const insuranceSearchSchema = z
  .object({
    product: z.enum(INSURANCE_PRODUCTS).describe("Insurance product type"),
    sumInsuredZar: z
      .number()
      .min(1000)
      .max(100_000_000)
      .describe("Sum insured (car value, rebuild cost, contents value or life cover) in ZAR"),
    ageYears: z
      .number()
      .int()
      .min(18)
      .max(100)
      .optional()
      .describe(
        "Age of the policyholder (not needed for phone cover, whose premium does not depend on age)",
      ),
    maxMonthlyBudgetZar: z
      .number()
      .min(0)
      .optional()
      .describe("Optional monthly budget ceiling in ZAR"),
    providers: z
      .array(z.string().min(1).max(60))
      .max(10)
      .optional()
      .describe("Only these insurers, when the person names them"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .describe("At most this many options, cheapest first; omit to return every match"),
  })
  .superRefine(insuranceAgeRefinement);

export const creditSearchSchema = z.object({
  principalZar: z.number().min(1000).max(personalLoanLimitZar).describe("Loan amount in ZAR"),
  termMonths: z
    .number()
    .int()
    .min(terms.personal.min)
    .max(terms.personal.max)
    .describe("Repayment term in months"),
  monthlyBudgetZar: z.number().min(0).optional().describe("Optional monthly budget ceiling in ZAR"),
  providers: z
    .array(z.string().min(1).max(60))
    .max(10)
    .optional()
    .describe("Only these lenders, when the person names them"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe("At most this many options, cheapest total cost first; omit to return every match"),
});

export const homeLoanSearchSchema = z.object({
  principalZar: z
    .number()
    .min(1000)
    .max(12000000)
    .describe("Amount borrowed after deposit in ZAR, excluding upfront initiation"),
  termMonths: z
    .number()
    .int()
    .min(terms.home.min)
    .max(terms.home.max)
    .describe("Repayment term in months"),
  monthlyBudgetZar: z.number().min(0).optional().describe("Optional monthly budget ceiling in ZAR"),
  providers: z
    .array(z.string().min(1).max(60))
    .max(10)
    .optional()
    .describe("Only these lenders, when the person names them"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe("At most this many options, cheapest total cost first; omit to return every match"),
});

/**
 * Opening a card at a wanted limit. Distinct from settling a balance: no
 * monthly payment is modelled, because amounts spent are unknown. The
 * `limit` below is a result count, never the wanted amount.
 */
export const creditCardLimitSearchSchema = z.object({
  desiredLimitZar: z
    .number()
    .min(100)
    .max(1000000)
    .describe("Credit limit the person wants on the card, in ZAR"),
  providers: z
    .array(z.string().min(1).max(60))
    .max(10)
    .optional()
    .describe("Only these issuers, when the person names them"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe("At most this many options, cheapest account fee first; omit to return every match"),
});

export const creditCardSearchSchema = z.object({
  balanceZar: z
    .number()
    .min(100)
    .max(1000000)
    .describe("Outstanding card balance to settle in ZAR"),
  monthlyPaymentZar: z
    .number()
    .min(100)
    .max(1000000)
    .describe("Fixed amount paid every month until the balance settles, in ZAR"),
  monthlyBudgetZar: z.number().min(0).optional().describe("Optional monthly budget ceiling in ZAR"),
  providers: z
    .array(z.string().min(1).max(60))
    .max(10)
    .optional()
    .describe("Only these issuers, when the person names them"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe("At most this many options, cheapest total cost first; omit to return every match"),
});

export const medicalYearSearchSchema = z
  .object({
    ...medicalSearchSchema.shape,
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
