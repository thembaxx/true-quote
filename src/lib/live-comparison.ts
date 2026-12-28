import { z } from "zod";
import { careEvents, kinds } from "./realtime";
import {
  medicalSearchSchema,
  insuranceSearchSchema,
  creditSearchSchema,
  homeLoanSearchSchema,
  creditCardLimitSearchSchema,
  creditCardSearchSchema,
} from "./inputs";
import { searchMedical } from "./engine/medical";
import { searchInsurance } from "./engine/insurance";
import { searchCredit } from "./engine/credit";
import { searchHomeLoan } from "./engine/home-loan";
import { searchCreditCard, searchCreditCards } from "./engine/credit-card";
import { careScenarios, claimScenarios } from "./engine/offer-scenarios";
import { formatZar as money, type BalancePoint } from "./engine/money";
import { parsePausedCategories } from "./kill-switch";
import { staleCategories } from "./freshness-guard";
import type { InlineOffer } from "./inline-result";

const scenario = z
  .object({
    kind: z.enum(kinds),
    care: z.enum(careEvents).optional(),
    claims: z.number().int().min(0).max(3).optional(),
    budgetZar: z.number().min(0).max(100000000).optional(),
    providers: z.array(z.string().min(1).max(60)).max(10).optional(),
    adults: z.number().optional(),
    children: z.number().optional(),
    childAges: z.array(z.number()).max(10).optional(),
    ageYears: z.number().optional(),
    creditableCoverYears: z.number().int().min(0).max(60).optional(),
    tiers: z
      .array(z.enum(["hospital-only", "saver", "comprehensive"]))
      .max(3)
      .optional(),
    product: z.string().optional(),
    sumInsuredZar: z.number().optional(),
    principalZar: z.number().optional(),
    termMonths: z.number().optional(),
    desiredLimitZar: z.number().optional(),
    balanceZar: z.number().optional(),
    monthlyPaymentZar: z.number().optional(),
  })
  .strict();
type Scenario = z.infer<typeof scenario>;
type Row = InlineOffer & {
  details: Record<string, string>;
  balanceTrend?: BalancePoint[];
  split?: { kind: "care" | "claims"; personalZar: number; otherZar: number; totalZar: number };
  repayableZar?: number;
  coverage?: {
    event: (typeof careEvents)[number];
    label: string;
    personalZar: number;
    billZar: number;
  }[];
};
export type LiveResult =
  | { error: string }
  | { input: Scenario; title: string; basis: string; notes: string[]; rows: Row[] };
function missing(error: z.ZodError) {
  return {
    error:
      "Please check " +
      error.issues.map((issue) => issue.path.join(".") + " " + issue.message).join(", "),
  };
}
export function compareLive(args: unknown): LiveResult {
  const parsed = scenario.safeParse(args);
  if (!parsed.success) return missing(parsed.error);
  const input = parsed.data;
  const { kind, budgetZar, care, claims } = input;
  const category = kind === "medical" || kind === "insurance" ? kind : "credit";
  if (parsePausedCategories().has(category) || staleCategories().has(category))
    return { error: "These rates are unavailable. Try another comparison." };
  const query = { ...input, limit: 3, maxMonthlyBudgetZar: budgetZar, monthlyBudgetZar: budgetZar };
  function finish(title: string, basis: string, notes: string[], rows: Row[]): LiveResult {
    if (!rows.length)
      return { error: "No matching options. Ask about changing the inputs or filters." };
    return { input, title, basis, notes, rows };
  }
  if (kind === "medical") {
    const p = medicalSearchSchema.safeParse(query);
    if (!p.success) return missing(p.error);
    if (!p.data.adults || (p.data.children && !p.data.childAges))
      return { error: "Confirm adult count and each child's age." };
    const result = searchMedical(p.data);
    const offers: InlineOffer[] = result.options.map((o) => ({
      category: "medical",
      productId: o.planId,
      provider: o.scheme,
      name: o.plan,
      monthlyZar: o.monthlyPremiumZar,
      finePrintCatch: o.finePrintCatch,
    }));
    const events = careEvents.map((event) => ({ event, costs: careScenarios(offers, event) }));
    const costs = events.find((item) => item.event === care)?.costs;
    return finish(
      `Medical aid · ${input.adults} ${input.adults === 1 ? "adult" : "adults"}, ${input.children} ${input.children === 1 ? "child" : "children"}`,
      "monthly premium",
      result.assumptions,
      offers.map((o, i) => {
        const details: Record<string, string> = {};
        const cost = costs?.[i];
        if (cost)
          details["Estimated out of pocket · " + care?.replaceAll("_", " ")] = money(
            cost.outOfPocketZar,
          );
        return {
          ...o,
          coverage: events.flatMap(({ event, costs }) => {
            const estimate = costs[i];
            return estimate
              ? [
                  {
                    event,
                    label: estimate.scenario,
                    personalZar: estimate.outOfPocketZar,
                    billZar: estimate.typicalCostZar,
                  },
                ]
              : [];
          }),
          details,
          ...(cost && {
            split: {
              kind: "care" as const,
              personalZar: cost.outOfPocketZar,
              otherZar: cost.medicalAidPaysZar,
              totalZar: cost.typicalCostZar,
            },
          }),
        };
      }),
    );
  }
  if (kind === "insurance") {
    if (input.product === "life" && claims !== undefined)
      return {
        error: "A claim-count scenario isn’t available for life cover. Compare premiums instead.",
      };
    const p = insuranceSearchSchema.safeParse(query);
    if (!p.success) return missing(p.error);
    const result = searchInsurance(p.data);
    if (!result.quotes.length) return { error: result.caveats.join(" ") };
    const offers: InlineOffer[] = result.quotes.map((o) => ({
      category: "insurance",
      productId: o.planId,
      provider: o.provider,
      name: o.plan,
      monthlyZar: o.monthlyPremiumZar,
      finePrintCatch: `First damage excess ${money(o.excessZar)}. ${o.finePrintCatch}`,
    }));
    const costs = claims !== undefined && claimScenarios({ kind, ...p.data }, offers, claims);
    return finish(
      money(p.data.sumInsuredZar) + " · " + p.data.product + " cover",
      "monthly premium",
      claims === undefined
        ? result.caveats
        : ["Damage excesses after day 90, excluding any payout.", ...result.caveats],
      offers.map((o, i) => {
        const q = result.quotes[i];
        const details: Record<string, string> = {
          "Annual premium": money(q.annualPremiumZar),
        };
        const cost = costs && costs[i];
        if (cost) {
          details["Combined excess"] = money(cost.excess);
          details["Year including excess"] = money(cost.year);
        }
        return {
          ...o,
          details,
          ...(cost && {
            split: {
              kind: "claims" as const,
              personalZar: cost.excess,
              otherZar: q.annualPremiumZar,
              totalZar: cost.year,
            },
          }),
        };
      }),
    );
  }
  if (kind === "credit-card-limit") {
    const p = creditCardLimitSearchSchema.safeParse(query);
    if (!p.success) return missing(p.error);
    const r = searchCreditCards(p.data);
    return finish(
      money(p.data.desiredLimitZar) + " card limit",
      "monthly fee",
      r.caveats,
      r.options.map((o) => ({
        category: "credit",
        productId: o.offerId,
        provider: o.lender,
        name: o.product,
        monthlyZar: o.monthlyFeeZar,
        finePrintCatch: o.finePrintCatch,
        details: { "Interest and limit": "On assessment" },
      })),
    );
  }
  if (kind === "credit-card-payoff") {
    const p = creditCardSearchSchema.safeParse(query);
    if (!p.success) return missing(p.error);
    const r = searchCreditCard(p.data);
    return finish(
      money(p.data.balanceZar) + " card balance",
      "monthly payment",
      r.caveats,
      r.options.map((o) => ({
        category: "credit",
        productId: o.offerId,
        provider: o.lender,
        name: o.product,
        monthlyZar: o.monthlyPaymentZar,
        balanceTrend: o.balanceTrend,
        repayableZar: o.totalRepayableZar,
        finePrintCatch: `Monthly fee ${money(o.monthlyFeeZar)}. ${o.finePrintCatch}`,
        details: {
          "Months to settle": String(o.monthsToSettle),
          "Total repayable": money(o.totalRepayableZar),
          "Annual rate": o.annualRatePct + "%",
        },
      })),
    );
  }
  const p = (kind === "credit" ? creditSearchSchema : homeLoanSearchSchema).safeParse(query);
  if (!p.success) return missing(p.error);
  const r = (kind === "credit" ? searchCredit : searchHomeLoan)(p.data);
  return finish(
    money(p.data.principalZar) +
      (kind === "credit" ? " personal" : " home") +
      " loan · " +
      p.data.termMonths +
      " months",
    "monthly repayment",
    r.caveats,
    r.options.map((o) => ({
      category: "credit",
      productId: o.offerId,
      provider: o.lender,
      name: o.product,
      monthlyZar: o.monthlyTotalZar,
      balanceTrend: o.balanceTrend,
      repayableZar: o.totalRepayableZar,
      finePrintCatch:
        ("monthlyServiceFeeZar" in o
          ? `Initiation fee ${money(o.initiationFeeZar)}. Monthly service fee ${money(o.monthlyServiceFeeZar)}. `
          : "") + o.finePrintCatch,
      details: {
        "Total repayable": money(o.totalRepayableZar),
        "Cost of credit": money(o.totalCostZar),
        "Annual rate": o.annualRatePct + "%",
      },
    })),
  );
}
