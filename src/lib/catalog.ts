import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import { z } from "zod";
import { FIELD_IDS } from "@/lib/intake";

const zarAmount = z.number().min(0).max(100_000_000);

/**
 * Generative UI catalog. Every prop maps 1:1 to a field returned by a tool in
 * src/lib/tools.ts, so the model copies values instead of computing them.
 */
export const uiCatalog = defineCatalog(schema, {
  components: {
    SectionGrid: {
      props: z.object({
        title: z.string().max(80),
        subtitle: z.string().max(200).optional(),
        columns: z.number().int().min(1).max(3),
      }),
      slots: ["default"],
      description:
        "Layout wrapper for comparisons. Wrap every group of AnnualCostCard, ProductComparisonCard, MetricCard or ScenarioSimulatorCard in one SectionGrid. columns: 1 to 3.",
    },
    MetricCard: {
      props: z.object({
        label: z.string().max(60),
        value: z.string().max(40),
        hint: z.string().max(160).optional(),
        tone: z.enum(["emerald", "amber", "neutral"]).optional(),
      }),
      description:
        "A single headline figure, such as a cheapest premium, an expected co-payment, an expected annual gap or a total cost. value is pre-formatted text such as 'R2 040 / month'.",
    },
    ProductComparisonCard: {
      props: z.object({
        productId: z.string().max(80),
        category: z.enum(["medical", "insurance", "credit"]),
        provider: z.string().max(60),
        name: z.string().max(80),
        monthlyZar: zarAmount,
        highlight: z.string().max(120).optional(),
        finePrintCatch: z.string().max(300),
        rank: z.number().int().min(1).optional(),
      }),
      description:
        "One offer from a search tool result. Field map: productId = planId (medical, insurance) or offerId (credit); provider = scheme (medical), provider (insurance) or lender (credit); name = plan (medical, insurance) or product (credit); monthlyZar = monthlyPremiumZar (medical, insurance) or monthlyTotalZar (credit); highlight = highlight when present. finePrintCatch is REQUIRED and is shown as an amber callout. Lock Quote is built in.",
    },
    AnnualCostCard: {
      props: z.object({
        productId: z.string().max(80),
        category: z.enum(["medical", "insurance", "credit"]),
        provider: z.string().max(60),
        name: z.string().max(80),
        monthlyPremiumZar: zarAmount,
        annualPremiumZar: zarAmount,
        annualShortfallZar: zarAmount,
        annualTotalZar: zarAmount,
        highlight: z.string().max(120).optional(),
        finePrintCatch: z.string().max(300),
        rank: z.number().int().min(1).optional(),
      }),
      description:
        "One plan priced over twelve months from planMedicalYear. Field map: productId = planId, provider = scheme, name = plan, monthlyPremiumZar = monthlyPremiumZar, annualPremiumZar = annualPremiumZar, annualShortfallZar = annualShortfallZar, annualTotalZar = annualTotalZar. annualTotalZar is the hero figure. finePrintCatch is REQUIRED and shown as an amber callout. Lock Quote is built in and locks monthlyPremiumZar.",
    },
    ScenarioSimulatorCard: {
      props: z.object({
        plan: z.string().max(120),
        scenario: z.string().max(80),
        typicalCostZar: zarAmount,
        medicalAidPaysZar: zarAmount,
        outOfPocketZar: zarAmount,
        caveat: z.string().max(300),
      }),
      description:
        "Out-of-pocket result from simulateOutOfPocket. plan = plan, scenario = scenario, caveat = caveat (copy as returned; it states the figures are benchmarks).",
    },
    ActionButton: {
      props: z.object({
        label: z.string().max(40),
        category: z.enum(["medical", "insurance", "credit"]),
        productId: z.string().max(80),
        productName: z.string().max(120),
        provider: z.string().max(60),
        monthlyZar: zarAmount,
        finePrintCatch: z.string().max(300),
        variant: z.enum(["primary", "secondary"]).optional(),
      }),
      description:
        "Call-to-action that opens the offer detail drawer for one product. Use only with values from a tool result. finePrintCatch is REQUIRED and must be copied exactly from the same rate-table row, so the drawer can never claim there is no catch.",
    },
    IntakeCard: {
      props: z.object({
        title: z.string().max(80),
        intro: z.string().max(200).optional(),
        fields: z.array(z.enum(FIELD_IDS)).min(1).max(8),
        submitLabel: z.string().max(40),
      }),
      description:
        "Collects details from the person before a quote can be priced: one question per step, then a review and submit. It contains no figures and is not a quote, so never put ZAR amounts, premiums, estimates or tool results in it. fields lists only the intake field ids this question needs, from dateOfBirth, adults, children, childAges, creditableCoverYears, monthlyIncome, chronicSpend, province, selfEmployed, sumInsured, loanAmount, loanTerm (1 to 8). childAges appears only as a follow-up step when there is at least one child. creditableCoverYears is asked only for a medical question and only estimates a late-joiner penalty. dateOfBirth feeds insurance age and, for medical, the late-joiner penalty only; medical schemes are community rated and may not charge more for an older member. Emit it alone, with no product card in the same turn.",
    },
    UnavailableCard: {
      props: z.object({
        title: z.string().max(60),
        reason: z.string().max(220),
        canStill: z.string().max(220).optional(),
        nextStep: z.string().max(80).optional(),
      }),
      description:
        "Use only when the data or a tool cannot answer the question. State the gap plainly in reason, never invent a figure, and put what can still be done in canStill. nextStep is one short line on where to go from here. It is not for a failed run; a stopped or broken turn is reported by the app, not by this card.",
    },
  },
  actions: {},
});
