/**
 * Shared catalog primitives used by every vertical.
 * Split from the monolithic catalog.ts so vertical-specific chunks
 * (medical, insurance, credit) can be loaded on demand.
 */

import "@/lib/zod-jitless";
import { z } from "zod";
import { FIELD_IDS } from "@/lib/intake";

export const zarAmount = z.number().min(0).max(100_000_000);
export const pctAmount = z.number().min(0).max(100);

/** Props every category offer card shares; each card adds only its own figures. */
export const offerCardBase = {
  productId: z.string().max(80),
  category: z.enum(["medical", "insurance", "credit"]),
  provider: z.string().max(60),
  name: z.string().max(80),
  monthlyZar: zarAmount,
  highlight: z.string().max(120).optional(),
  rank: z.number().int().min(1).optional(),
  withinBudget: z.boolean().optional(),
  impactZar: zarAmount.optional(),
  impactLabel: z.string().max(80).optional(),
  nextActionLabel: z.string().max(40).optional(),
  categoryChip: z.enum(["cash-flow", "spending", "reserves", "savings", "credit"]).optional(),
};

/** Component definitions shared across all verticals. */
export const sharedComponents = {
  SectionGrid: {
    props: z.object({
      title: z.string().max(80),
      subtitle: z.string().max(200).optional(),
      columns: z.number().int().min(1).max(3),
    }),
    slots: ["default"] as ["default"],
    description:
      "Layout wrapper for comparisons. Wrap every group of AnnualCostCard, MedicalAidCard, InsuranceCard, PersonalLoanCard, CreditCardLimitCard, CreditCardPayoffCard, HomeLoanCard, MetricCard or ScenarioSimulatorCard in one SectionGrid. columns: 1 to 3.",
  },
  MetricCard: {
    props: z.object({
      label: z.string().max(60),
      value: z.string().max(40),
      amountZar: zarAmount.optional(),
      cadence: z.enum(["month", "year", "term", "once"]).optional(),
      hint: z.string().max(160).optional(),
      tone: z.enum(["emerald", "amber", "neutral"]).optional(),
    }),
    description:
      "A single headline figure, such as a cheapest premium, an expected co-payment, an expected annual gap or a total cost. value is pre-formatted text such as 'R2 040 / month'. Always also set amountZar to the same tool figure as a number and cadence to its unit.",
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
      "Call-to-action that opens the offer detail drawer for one product. Use only with values from a tool result. finePrintCatch is REQUIRED.",
  },
  IntakeCard: {
    props: z.object({
      title: z.string().max(80),
      intro: z.string().max(200).optional(),
      fields: z.array(z.enum(FIELD_IDS)).min(1).max(8),
      submitLabel: z.string().max(40),
    }),
    description:
      "Collects details from the person before a quote can be priced. Contains no figures. Emit it alone, with no product card in the same turn.",
  },
  CompareTableCard: {
    props: z.object({
      title: z.string().max(80).optional(),
      category: z.enum(["medical", "insurance", "credit"]),
      productIds: z.array(z.string().max(80)).min(2).max(4),
      differencesOnly: z.boolean().optional(),
    }),
    description:
      "Attribute-by-attribute comparison of two to four offers already priced in this turn. The table is built from the rate rows; never put amounts in it. Emit it after the comparison cards.",
  },
  CaveatsCard: {
    props: z.object({
      title: z.string().max(60).optional(),
      items: z.array(z.string().max(300)).min(1).max(6),
    }),
    description:
      "The assumptions and caveats a tool returned for this turn, copied exactly. Emit it once per turn, after the priced cards.",
  },
  QuoteCheckCard: {
    props: z.object({
      productId: z.string().max(80),
      category: z.enum(["medical", "insurance", "credit"]),
    }),
    description:
      "A 'Before you choose' checklist for one priced card. Questions are derived by the app from the rate table's gaps. Emit it once, only when asked what to confirm before choosing.",
  },
  ChartCard: {
    props: z.object({
      title: z.string().max(80).optional(),
      subtitle: z.string().max(200).optional(),
      seriesLabel: z.string().max(120).optional(),
      points: z
        .array(z.object({ label: z.string().max(40), valueZar: zarAmount }))
        .min(2)
        .max(36),
      caption: z.string().max(200).optional(),
      comparisonPoints: z
        .array(z.object({ label: z.string().max(40), valueZar: zarAmount }))
        .min(2)
        .max(36)
        .optional(),
      comparisonLabel: z.string().max(120).optional(),
    }),
    description:
      "A bar chart of a balance over time, from a tool result's balanceTrend array. Copy points exactly. Emit one per turn, after the cards, for the rank 1 option.",
  },
  RefineButton: {
    props: z.object({
      label: z.string().max(60),
      promptText: z.string().max(300),
      variant: z.enum(["primary", "secondary"]).optional(),
    }),
    description:
      "A follow-up that sends promptText as the person's next message. Emit at most three, after the answer and outside any SectionGrid.",
  },
  UnavailableCard: {
    props: z.object({
      title: z.string().max(60),
      reason: z.string().max(220),
      canStill: z.string().max(220).optional(),
      nextStep: z.string().max(80).optional(),
    }),
    description:
      "Use only when the data or a tool cannot answer the question. State the gap plainly in reason.",
  },
} as const;

/** Actions shared across all verticals. */
export const sharedActions = {
  refineQuery: {
    params: z.object({ promptText: z.string().min(1).max(300) }),
    description:
      "Send promptText as the person's next message. Any amount in promptText must come from a tool result in the turn.",
  },
  runScenario: {
    params: z.object({
      planId: z.string().max(80),
      planName: z.string().min(1).max(120),
      scenario: z.enum([
        "gp_visit",
        "specialist",
        "day_surgery",
        "hospital_admission",
        "chronic_medication",
      ]),
    }),
    description:
      "Ask what one healthcare scenario would cost out of pocket on one named plan from this turn.",
  },
} as const;
