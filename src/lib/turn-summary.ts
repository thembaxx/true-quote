import "@/lib/zod-jitless";
import { isToolUIPart, type UIMessage } from "ai";
import { formatZar, round2 } from "@/lib/engine/money";

/**
 * The annual view of a finished turn, derived from the same tool results the verifier reads.
 *
 * It never invents a figure: a premium is annualised by twelve, an annual total is copied,
 * and a spread is the difference between two returned options with the baseline named.
 * The summary bar is only rendered when the turn's cards pass verifySpec.
 */

export type SummaryCategory = "medical" | "insurance" | "credit" | "household" | "scenario";

export type SummaryTone = "gain" | "warn" | "neutral";

export interface SummaryNote {
  zar: number;
  label: string;
  tone: SummaryTone;
}

/** The cheapest offer in a view, in the same shape a card locks with. */
export interface SummaryOption {
  productId: string;
  category: "medical" | "insurance" | "credit";
  provider: string;
  name: string;
  monthlyZar: number;
  finePrintCatch: string;
  riskLabel?: string;
  riskZar?: number;
}

export interface TurnSummary {
  category: SummaryCategory;
  /** What the headline figure is, in schedule language. */
  headlineLabel: string;
  headlineZar: number;
  /** "a year" or "over 36 months". */
  cadence: string;
  /** "4 plans priced". */
  countLabel: string;
  /** How many offers the headline figure is drawn from. */
  count: number;
  /** Mean of the same figures the headline is drawn from, in their own unit. */
  averageZar: number;
  /** The cheapest offer, ready to lock. Absent when the view mixes products. */
  cheapest?: SummaryOption;
  /** What the headline includes, so it cannot be read as more than it is. */
  basis: string;
  source: string;
  note?: SummaryNote;
}

/** What changed between two comparable summaries, in the headline's own unit. */
export interface TurnChange {
  /** Absolute difference between the two headline figures. */
  zar: number;
  previousZar: number;
  currentZar: number;
  tone: SummaryTone;
  label: string;
}

/**
 * The proactive "what changed and why" line (Origin lesson 4), stated only
 * when the two summaries are like-for-like: same category, headline and
 * cadence, so a premium is never compared with an annual total. Both figures
 * come from tool results; the difference is arithmetic, never a forecast.
 * Lower is better for every headline this module derives (premiums, totals,
 * fees and care gaps); a rise reads as a warning, not a verdict on the plan.
 */
export function compareTurnSummaries(
  previous: TurnSummary | null | undefined,
  current: TurnSummary | null | undefined,
): TurnChange | null {
  if (!previous || !current) return null;
  if (
    previous.category !== current.category ||
    previous.cadence !== current.cadence ||
    previous.headlineLabel !== current.headlineLabel
  ) {
    return null;
  }
  const delta = current.headlineZar - previous.headlineZar;
  if (!Number.isFinite(delta) || Math.abs(delta) < 0.005) return null;
  const lower = delta < 0;
  return {
    zar: Math.abs(delta),
    previousZar: previous.headlineZar,
    currentZar: current.headlineZar,
    tone: lower ? "gain" : "warn",
    label: lower ? "lower than the previous comparison" : "higher than the previous comparison",
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

const numberAt = (value: unknown, key: string): number | null => {
  if (!isRecord(value)) return null;
  const found = value[key];
  return isNumber(found) ? found : null;
};

const stringAt = (value: unknown, key: string): string | null => {
  if (!isRecord(value)) return null;
  const found = value[key];
  return typeof found === "string" && found.trim() ? found.trim() : null;
};

function inputsOf(output: unknown): Record<string, unknown> {
  return isRecord(output) && isRecord(output.inputs) ? output.inputs : {};
}

function outputsOf(message: UIMessage): Map<string, unknown> {
  const outputs = new Map<string, unknown>();
  for (const part of message.parts) {
    if (!isToolUIPart(part) || part.state !== "output-available") continue;
    outputs.set(part.type.slice("tool-".length), part.output);
  }
  return outputs;
}

function countLabel(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many} priced`;
}

function averageOf(values: number[]): number {
  // Exact mean: rounding to whole rand before an annualisation would drift the average by
  // up to R6 a year. Callers round to cents once, at the figure they display.
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** Reads the offer behind a three-figure row, keeping every figure the rate table returned. */
function offer(
  row: Record<string, unknown>,
  category: SummaryOption["category"],
  idKey: string,
  providerKey: string,
  nameKey: string,
  monthlyKey: string,
): SummaryOption | undefined {
  const productId = stringAt(row, idKey);
  const provider = stringAt(row, providerKey);
  const name = stringAt(row, nameKey);
  const monthlyZar = numberAt(row, monthlyKey);
  const finePrintCatch = stringAt(row, "finePrintCatch");
  if (!productId || !provider || !name || monthlyZar === null || !finePrintCatch) return undefined;
  return { productId, category, provider, name, monthlyZar, finePrintCatch };
}

function fromMedicalYear(output: unknown): TurnSummary | null {
  const rows = asArray(isRecord(output) ? output.options : null).filter(isRecord);
  const totals = rows.map((option) => numberAt(option, "annualTotalZar")).filter(isNumber);

  if (totals.length === 0) return null;

  const cheapest = Math.min(...totals);
  const dearest = Math.max(...totals);
  const spread = dearest - cheapest;
  const cheapestRow = rows.find((option) => numberAt(option, "annualTotalZar") === cheapest);
  const cheapestOffer = cheapestRow
    ? offer(cheapestRow, "medical", "planId", "scheme", "plan", "monthlyPremiumZar")
    : undefined;
  const riskZar = cheapestRow ? numberAt(cheapestRow, "annualShortfallZar") : null;

  return {
    category: "medical",
    headlineLabel: "Cheapest annual cost of care",
    headlineZar: cheapest,
    cadence: "a year",
    countLabel: countLabel(totals.length, "plan", "plans"),
    count: totals.length,
    averageZar: round2(averageOf(totals)),
    ...(cheapestOffer
      ? {
          cheapest: {
            ...cheapestOffer,
            ...(riskZar !== null ? { riskLabel: "Expected out-of-pocket care", riskZar } : {}),
          },
        }
      : {}),
    basis: "Includes a year of premiums and estimated out-of-pocket costs.",
    source: "medical rate table",
    ...(spread > 0
      ? {
          note: {
            zar: spread,
            label: "a year below the dearest plan",
            tone: "gain" as const,
          },
        }
      : {}),
  };
}

function fromHousehold(output: unknown): TurnSummary | null {
  const annual = numberAt(output, "annualTotalZar");
  if (annual === null) return null;

  const lines = asArray(isRecord(output) ? output.parts : null).length;
  const gap = numberAt(output, "budgetGapZar");
  const budget = numberAt(inputsOf(output), "monthlyBudgetZar");

  // The annual gap is measured against twelve budgets, not by annualising
  // the monthly gap: the annual total is not twelve monthly totals (it
  // carries the care gap and once-off fees), so gap x 12 understated it.
  const annualGap = budget !== null ? budget * 12 - annual : gap !== null ? gap * 12 : null;
  const note: SummaryNote | undefined =
    annualGap !== null && annualGap !== 0
      ? {
          zar: Math.abs(annualGap),
          label: annualGap > 0 ? "a year under your budget" : "a year over your budget",
          tone: annualGap > 0 ? "gain" : "warn",
        }
      : undefined;

  return {
    category: "household",
    headlineLabel: "Cheapest-line household total",
    headlineZar: annual,
    cadence: "a year",
    countLabel: countLabel(lines, "line", "lines"),
    count: lines,
    averageZar: annual,
    basis: budget
      ? `Cheapest line in each category, measured against ${formatZar(budget)} a month.`
      : "Cheapest line in each category, added together.",
    source: "rate tables",
    ...(note ? { note } : {}),
  };
}

function fromMedicalSearch(output: unknown): TurnSummary | null {
  const rows = asArray(isRecord(output) ? output.options : null).filter(isRecord);
  const monthly = rows.map((option) => numberAt(option, "monthlyPremiumZar")).filter(isNumber);

  if (monthly.length === 0) return null;

  const cheapest = Math.min(...monthly) * 12;
  const dearest = Math.max(...monthly) * 12;
  const spread = dearest - cheapest;
  const cheapestOffer = offer(
    rows.find((row) => numberAt(row, "monthlyPremiumZar") === Math.min(...monthly)) ?? {},
    "medical",
    "planId",
    "scheme",
    "plan",
    "monthlyPremiumZar",
  );

  return {
    category: "medical",
    headlineLabel: "Cheapest annual premium",
    headlineZar: cheapest,
    cadence: "a year",
    countLabel: countLabel(monthly.length, "plan", "plans"),
    count: monthly.length,
    averageZar: round2(averageOf(monthly) * 12),
    ...(cheapestOffer ? { cheapest: cheapestOffer } : {}),
    basis: "Premiums only. The year's out-of-pocket care gap is priced separately.",
    source: "medical rate table",
    ...(spread > 0
      ? {
          note: {
            zar: spread,
            label: "a year below the dearest premium",
            tone: "gain" as const,
          },
        }
      : {}),
  };
}

function fromInsuranceSearch(output: unknown): TurnSummary | null {
  const rows = asArray(isRecord(output) ? output.quotes : null).filter(isRecord);
  const monthly = rows.map((quote) => numberAt(quote, "monthlyPremiumZar")).filter(isNumber);

  if (monthly.length === 0) return null;

  const cheapest = Math.min(...monthly) * 12;
  const dearest = Math.max(...monthly) * 12;
  const spread = dearest - cheapest;
  const cheapestOffer = offer(
    rows.find((row) => numberAt(row, "monthlyPremiumZar") === Math.min(...monthly)) ?? {},
    "insurance",
    "planId",
    "provider",
    "plan",
    "monthlyPremiumZar",
  );

  return {
    category: "insurance",
    headlineLabel: "Cheapest annual premium",
    headlineZar: cheapest,
    cadence: "a year",
    countLabel: countLabel(monthly.length, "quote", "quotes"),
    count: monthly.length,
    averageZar: round2(averageOf(monthly) * 12),
    ...(cheapestOffer ? { cheapest: cheapestOffer } : {}),
    basis: "Premiums only. Excess and exclusions are on each card.",
    source: "insurance rate table",
    ...(spread > 0
      ? {
          note: {
            zar: spread,
            label: "a year below the dearest quote",
            tone: "gain" as const,
          },
        }
      : {}),
  };
}

function fromCredit(output: unknown): TurnSummary | null {
  const rows = asArray(isRecord(output) ? output.options : null).filter(isRecord);
  const costs = rows.map((option) => numberAt(option, "totalCostZar")).filter(isNumber);

  if (costs.length === 0) return null;

  const cheapest = Math.min(...costs);
  const dearest = Math.max(...costs);
  const spread = dearest - cheapest;
  const term = numberAt(inputsOf(output), "termMonths");
  const cheapestOffer = offer(
    rows.find((row) => numberAt(row, "totalCostZar") === cheapest) ?? {},
    "credit",
    "offerId",
    "lender",
    "product",
    "monthlyTotalZar",
  );

  return {
    category: "credit",
    headlineLabel: "Lowest cost of credit",
    headlineZar: cheapest,
    cadence: term ? `over ${term} months` : "over the term",
    countLabel: countLabel(costs.length, "offer", "offers"),
    count: costs.length,
    averageZar: round2(averageOf(costs)),
    ...(cheapestOffer ? { cheapest: cheapestOffer } : {}),
    basis: "Interest, NCA-capped fees and credit life, before an affordability assessment.",
    source: "personal loan rate table",
    ...(spread > 0
      ? {
          note: {
            zar: spread,
            label: "below the dearest offer over the term",
            tone: "gain" as const,
          },
        }
      : {}),
  };
}

function fromHomeLoan(output: unknown): TurnSummary | null {
  const rows = asArray(isRecord(output) ? output.options : null).filter(isRecord);
  const costs = rows.map((option) => numberAt(option, "totalCostZar")).filter(isNumber);
  if (costs.length === 0) return null;
  const cheapest = Math.min(...costs);
  const dearest = Math.max(...costs);
  const cheapestOffer = offer(
    rows.find((row) => numberAt(row, "totalCostZar") === cheapest) ?? {},
    "credit",
    "offerId",
    "lender",
    "product",
    "monthlyTotalZar",
  );
  const term = numberAt(inputsOf(output), "termMonths");
  return {
    category: "credit",
    headlineLabel: "Lowest home loan cost",
    headlineZar: cheapest,
    cadence: term ? `over ${term} months` : "over the term",
    countLabel: countLabel(costs.length, "offer", "offers"),
    count: costs.length,
    averageZar: round2(averageOf(costs)),
    ...(cheapestOffer ? { cheapest: cheapestOffer } : {}),
    basis: "Interest over the full term. Registration and transfer costs are extra.",
    source: "home loan rate table",
    ...(dearest > cheapest
      ? {
          note: {
            zar: dearest - cheapest,
            label: "below the dearest offer over the term",
            tone: "gain" as const,
          },
        }
      : {}),
  };
}

function fromCreditCard(output: unknown): TurnSummary | null {
  const rows = asArray(isRecord(output) ? output.options : null).filter(isRecord);
  const costs = rows.map((option) => numberAt(option, "totalCostZar")).filter(isNumber);
  if (costs.length === 0) return null;
  const cheapest = Math.min(...costs);
  const dearest = Math.max(...costs);
  const cheapestRow = rows.find((row) => numberAt(row, "totalCostZar") === cheapest) ?? {};
  const cheapestOffer = offer(
    cheapestRow,
    "credit",
    "offerId",
    "lender",
    "product",
    "monthlyPaymentZar",
  );
  const months = numberAt(cheapestRow, "monthsToSettle");
  return {
    category: "credit",
    headlineLabel: "Lowest card payoff cost",
    headlineZar: cheapest,
    cadence: months ? `over ${months} months` : "to settle",
    countLabel: countLabel(costs.length, "card", "cards"),
    count: costs.length,
    averageZar: round2(averageOf(costs)),
    ...(cheapestOffer ? { cheapest: cheapestOffer } : {}),
    basis: "Interest and fees while paying the fixed amount every month.",
    source: "credit card rate table",
    ...(dearest > cheapest
      ? {
          note: {
            zar: dearest - cheapest,
            label: "below the dearest card to settle",
            tone: "gain" as const,
          },
        }
      : {}),
  };
}

function fromCreditCardLimit(output: unknown): TurnSummary | null {
  const rows = asArray(isRecord(output) ? output.options : null).filter(isRecord);
  const fees = rows.map((option) => numberAt(option, "monthlyFeeZar")).filter(isNumber);
  if (fees.length === 0) return null;

  const cheapest = Math.min(...fees);
  const dearest = Math.max(...fees);
  const cheapestRow = rows.find((row) => numberAt(row, "monthlyFeeZar") === cheapest) ?? {};
  const cheapestOffer = offer(
    cheapestRow,
    "credit",
    "offerId",
    "lender",
    "product",
    "monthlyFeeZar",
  );
  return {
    category: "credit",
    headlineLabel: "Lowest card account fee",
    headlineZar: cheapest,
    cadence: "a month",
    countLabel: countLabel(fees.length, "card", "cards"),
    count: fees.length,
    averageZar: round2(averageOf(fees)),
    ...(cheapestOffer ? { cheapest: cheapestOffer } : {}),
    basis: "Account fee a month, before interest on amounts you spend.",
    source: "credit card rate table",
    ...(dearest > cheapest
      ? {
          note: {
            zar: dearest - cheapest,
            label: "below the dearest card account fee",
            tone: "gain" as const,
          },
        }
      : {}),
  };
}

function fromScenario(output: unknown): TurnSummary | null {
  const annual = numberAt(output, "annualShortfallZar");
  if (annual === null) return null;

  const outOfPocket = numberAt(output, "outOfPocketZar");
  const plan = stringAt(output, "plan");
  const scenario = stringAt(output, "scenario");

  return {
    category: "scenario",
    headlineLabel: "Expected annual care gap",
    headlineZar: annual,
    cadence: "a year",
    countLabel: plan ? `Benchmark for ${plan}` : "One benchmark event",
    count: 1,
    averageZar: annual,
    basis: "Benchmark costs, not a quote for specific treatment.",
    source: "medical benchmark",
    ...(outOfPocket !== null && outOfPocket > 0
      ? {
          note: {
            zar: outOfPocket,
            label: `out of pocket for ${scenario ?? "the event"}`,
            tone: "neutral" as const,
          },
        }
      : {}),
  };
}

/** The broadest annual view in a finished turn, or null when it priced nothing to summarise. */
export function readTurnSummary(message: UIMessage | null | undefined): TurnSummary | null {
  if (!message) return null;
  const outputs = outputsOf(message);

  return (
    fromHousehold(outputs.get("planHousehold")) ??
    fromMedicalYear(outputs.get("planMedicalYear")) ??
    fromMedicalSearch(outputs.get("searchMedicalPlans")) ??
    fromInsuranceSearch(outputs.get("searchInsuranceQuotes")) ??
    fromCredit(outputs.get("calculateCreditOptions")) ??
    fromHomeLoan(outputs.get("calculateHomeLoanOptions")) ??
    fromCreditCard(outputs.get("calculateCreditCardOptions")) ??
    fromCreditCardLimit(outputs.get("searchCreditCards")) ??
    fromScenario(outputs.get("simulateOutOfPocket"))
  );
}
