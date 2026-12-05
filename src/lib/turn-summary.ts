import { isToolUIPart, type UIMessage } from "ai";
import { formatZar } from "@/lib/engine/money";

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

export interface TurnSummary {
  category: SummaryCategory;
  /** What the headline figure is, in schedule language. */
  headlineLabel: string;
  headlineZar: number;
  /** "a year" or "over 36 months". */
  cadence: string;
  /** "4 plans priced". */
  countLabel: string;
  /** What the headline includes, so it cannot be read as more than it is. */
  basis: string;
  source: string;
  note?: SummaryNote;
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

function fromMedicalYear(output: unknown): TurnSummary | null {
  const totals = asArray(isRecord(output) ? output.options : null)
    .map((option) => numberAt(option, "annualTotalZar"))
    .filter(isNumber);

  if (totals.length === 0) return null;

  const cheapest = Math.min(...totals);
  const dearest = Math.max(...totals);
  const spread = dearest - cheapest;

  return {
    category: "medical",
    headlineLabel: "Cheapest annual cost of care",
    headlineZar: cheapest,
    cadence: "a year",
    countLabel: countLabel(totals.length, "plan", "plans"),
    basis: "Twelve premiums plus the expected out-of-pocket year.",
    source: "2025 medical rate table",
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

  const note: SummaryNote | undefined =
    gap !== null && gap !== 0
      ? {
          zar: Math.abs(gap) * 12,
          label: gap > 0 ? "a year under your budget" : "a year over your budget",
          tone: gap > 0 ? "gain" : "warn",
        }
      : undefined;

  return {
    category: "household",
    headlineLabel: "Household annual total",
    headlineZar: annual,
    cadence: "a year",
    countLabel: countLabel(lines, "line", "lines"),
    basis: budget
      ? `Cheapest line in each category, measured against ${formatZar(budget)} a month.`
      : "Cheapest line in each category, added together.",
    source: "2025 rate tables",
    ...(note ? { note } : {}),
  };
}

function fromMedicalSearch(output: unknown): TurnSummary | null {
  const monthly = asArray(isRecord(output) ? output.options : null)
    .map((option) => numberAt(option, "monthlyPremiumZar"))
    .filter(isNumber);

  if (monthly.length === 0) return null;

  const cheapest = Math.min(...monthly) * 12;
  const dearest = Math.max(...monthly) * 12;
  const spread = dearest - cheapest;

  return {
    category: "medical",
    headlineLabel: "Cheapest annual premium",
    headlineZar: cheapest,
    cadence: "a year",
    countLabel: countLabel(monthly.length, "plan", "plans"),
    basis: "Premiums only. The year's out-of-pocket care gap is priced separately.",
    source: "2025 medical rate table",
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
  const monthly = asArray(isRecord(output) ? output.quotes : null)
    .map((quote) => numberAt(quote, "monthlyPremiumZar"))
    .filter(isNumber);

  if (monthly.length === 0) return null;

  const cheapest = Math.min(...monthly) * 12;
  const dearest = Math.max(...monthly) * 12;
  const spread = dearest - cheapest;

  return {
    category: "insurance",
    headlineLabel: "Cheapest annual premium",
    headlineZar: cheapest,
    cadence: "a year",
    countLabel: countLabel(monthly.length, "quote", "quotes"),
    basis: "Premiums only. Excess and exclusions are on each card.",
    source: "2025 insurance rate table",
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
  const costs = asArray(isRecord(output) ? output.options : null)
    .map((option) => numberAt(option, "totalCostZar"))
    .filter(isNumber);

  if (costs.length === 0) return null;

  const cheapest = Math.min(...costs);
  const dearest = Math.max(...costs);
  const spread = dearest - cheapest;
  const term = numberAt(inputsOf(output), "termMonths");

  return {
    category: "credit",
    headlineLabel: "Lowest cost of credit",
    headlineZar: cheapest,
    cadence: term ? `over ${term} months` : "over the term",
    countLabel: countLabel(costs.length, "offer", "offers"),
    basis: "Interest, NCA-capped fees and credit life, before an affordability assessment.",
    source: "2025 personal loan table",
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
    basis: "Benchmark costs, not a quote for specific treatment.",
    source: "2025 medical benchmark",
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
    fromScenario(outputs.get("simulateOutOfPocket"))
  );
}
