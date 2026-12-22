/**
 * The transcript activity behind one assistant turn, modelled after Pi Roam's
 * ToolActivity contract: each tool call gets a present-tense label while it
 * runs, a past-tense label once it settles, an argument line, a short failure
 * word, its own detail rows and a summary phrase. The wheel row shows the
 * newest running label in the present tense and rolls to the summary phrase
 * when the run ends. Pure: no React, no storage, no network. It reads the
 * message parts as they arrive, so a live turn and a recorded turn share one
 * model and the activity cannot drift from what the tools actually returned.
 */
import { formatZar } from "@/lib/engine/money";

export type TurnStepStatus = "running" | "done" | "failed";
export type TurnToolKind = "search" | "calculate" | "simulate" | "total";

export interface TurnInputRow {
  label: string;
  value: string;
}

export interface TurnStep {
  id: string;
  tool: string;
  kind: TurnToolKind;
  /** Present-tense label shown while the call is still running. */
  runningLabel: string;
  /** Past-tense label shown once the call has settled. */
  pastLabel: string;
  /** One short line naming what this call was about. */
  argument: string;
  status: TurnStepStatus;
  /** Short failure word ("timed out", "failed"), set when status is failed. */
  failure?: string;
  inputRows: TurnInputRow[];
  /** What the call returned, for the detail section. */
  outputText?: string;
}

export interface TurnActivityModel {
  steps: TurnStep[];
  /** The newest running call, if any. */
  running: TurnStep | null;
  active: boolean;
  /** Sentence-case summary phrase for the settled wheel. */
  summary: string;
  failedCount: number;
}

interface ToolCopy {
  kind: TurnToolKind;
  running: string;
  past: string;
  summary: (count: number) => string;
}

const TOOL_COPY: Record<string, ToolCopy> = {
  searchMedicalPlans: {
    kind: "search",
    running: "Checking medical aid rates",
    past: "Checked medical aid rates",
    summary: (count) =>
      count === 1 ? "checked medical aid rates" : `checked medical aid rates for ${count} searches`,
  },
  planMedicalYear: {
    kind: "calculate",
    running: "Pricing a full year of care",
    past: "Priced a full year of care",
    summary: (count) =>
      count === 1 ? "priced a full year of care" : `priced ${count} full-year scenarios`,
  },
  simulateOutOfPocket: {
    kind: "simulate",
    running: "Simulating out-of-pocket costs",
    past: "Simulated out-of-pocket costs",
    summary: (count) =>
      count === 1 ? "simulated out-of-pocket costs" : `simulated ${count} out-of-pocket scenarios`,
  },
  planHousehold: {
    kind: "total",
    running: "Adding up the household total",
    past: "Added up the household total",
    summary: (count) =>
      count === 1 ? "added up the household total" : `added up ${count} household totals`,
  },
  searchInsuranceQuotes: {
    kind: "search",
    running: "Checking insurance quotes",
    past: "Checked insurance quotes",
    summary: (count) =>
      count === 1 ? "checked insurance quotes" : `checked insurance quotes for ${count} asks`,
  },
  calculateCreditOptions: {
    kind: "calculate",
    running: "Comparing personal loan offers",
    past: "Compared personal loan offers",
    summary: (count) =>
      count === 1
        ? "compared personal loan offers"
        : `compared personal loan offers for ${count} amounts`,
  },
  calculateHomeLoanOptions: {
    kind: "calculate",
    running: "Comparing home loan offers",
    past: "Compared home loan offers",
    summary: (count) =>
      count === 1 ? "compared home loan offers" : `compared home loan offers for ${count} amounts`,
  },
  calculateCreditCardOptions: {
    kind: "calculate",
    running: "Working out the card payoff",
    past: "Worked out the card payoff",
    summary: (count) =>
      count === 1 ? "worked out the card payoff" : `worked out ${count} card payoffs`,
  },
  searchCreditCards: {
    kind: "search",
    running: "Comparing credit cards",
    past: "Compared credit cards",
    summary: (count) =>
      count === 1 ? "compared credit cards" : `compared credit cards for ${count} limits`,
  },
};

function copyFor(tool: string): ToolCopy {
  const known = TOOL_COPY[tool];
  if (known) return known;
  return {
    kind: "calculate",
    running: `Running ${tool}`,
    past: `Ran ${tool}`,
    summary: (count) => (count === 1 ? `used ${tool}` : `used ${tool} ${count} times`),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const finiteNumber = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

const textValue = (value: unknown): string | undefined =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;

function isMoneyKey(key: string): boolean {
  return /(zar|amount|premium|fee|balance|payment|budget|principal|instalment|suminsured|desiredlimit)/i.test(
    key,
  );
}

const INPUT_LABELS: Record<string, string> = {
  adults: "Adults",
  children: "Children",
  childAges: "Children's ages",
  gpVisitsPerYear: "GP visits a year",
  specialistVisitsPerYear: "Specialist visits a year",
  admissionsPerYear: "Hospital admissions a year",
  chronicMonthlyZar: "Chronic medicine (rand) a month",
  maxMonthlyBudgetZar: "Monthly budget (rand)",
  monthlyBudgetZar: "Monthly budget (rand)",
  province: "Province",
  ageYears: "Age",
  creditableCoverYears: "Previous cover (years)",
  planId: "Plan ID",
  product: "Product",
  scenario: "Scenario",
  sumInsuredZar: "Sum insured (rand)",
  principalZar: "Loan amount (rand)",
  termMonths: "Term (months)",
  balanceZar: "Card balance (rand)",
  monthlyPaymentZar: "Monthly payment (rand)",
  desiredLimitZar: "Wanted limit (rand)",
};

const WORD_LABELS: Record<string, string> = {
  gp: "GP",
  id: "ID",
  zar: "rand",
  pct: "%",
};

/** Human label for an input key: sumInsuredZar -> "Sum insured (rand)". */
function formatInputKey(key: string): string {
  const known = INPUT_LABELS[key];
  if (known) return known;
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((word, index) => {
      const mapped = WORD_LABELS[word.toLowerCase()];
      if (mapped) return mapped;
      return index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word.toLowerCase();
    });
  if (words.length === 0) return key;
  if (words[words.length - 1] === "rand") {
    words.pop();
    return `${words.join(" ")} (rand)`;
  }
  if (words[words.length - 1] === "%") {
    words.pop();
    return `${words.join(" ")} (%)`;
  }
  return words.join(" ");
}

function formatInputValue(key: string, value: unknown): string {
  if (Array.isArray(value)) {
    return value.every((item) => typeof item === "string" || typeof item === "number")
      ? value.join(", ")
      : JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "-";
    return isMoneyKey(key) ? formatZar(value) : String(value);
  }
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (value === null || value === undefined) return "-";
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch {
      return "-";
    }
  }
  return String(value);
}

function inputRows(input: unknown): TurnInputRow[] {
  if (!isRecord(input)) return [];
  return Object.entries(input)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => ({
      key,
      label: formatInputKey(key),
      value: formatInputValue(key, value),
    }))
    .sort((a, b) => (a.label < b.label ? -1 : a.label > b.label ? 1 : 0))
    .map(({ label, value }) => ({ label, value }));
}

function householdBit(input: Record<string, unknown>): string | undefined {
  const adults = finiteNumber(input.adults);
  const children = finiteNumber(input.children);
  if (adults === undefined && children === undefined) return undefined;
  const parts: string[] = [];
  if (adults !== undefined) parts.push(`${adults} ${adults === 1 ? "adult" : "adults"}`);
  if (children !== undefined) parts.push(`${children} ${children === 1 ? "child" : "children"}`);
  return parts.join(", ");
}

function titleWord(value: string): string {
  return value.replace(/^./, (letter) => letter.toUpperCase());
}

/** One short line naming what a call was about, copied only from its input. */
function argumentFor(tool: string, input: unknown): string {
  if (!isRecord(input)) return "";
  const bits: string[] = [];
  const household = householdBit(input);
  if (household) bits.push(household);

  if (tool === "searchMedicalPlans" || tool === "planMedicalYear") {
    const visits = finiteNumber(input.gpVisitsPerYear);
    if (visits !== undefined) bits.push(`${visits} GP ${visits === 1 ? "visit" : "visits"}`);
    const budget = finiteNumber(input.maxMonthlyBudgetZar) ?? finiteNumber(input.monthlyBudgetZar);
    if (budget !== undefined) bits.push(`budget ${formatZar(budget)} a month`);
    const chronic = finiteNumber(input.chronicMonthlyZar);
    if (chronic !== undefined && chronic > 0)
      bits.push(`chronic medicine ${formatZar(chronic)} a month`);
    const province = textValue(input.province);
    if (province) bits.push(province);
  } else if (tool === "planHousehold") {
    const budget = finiteNumber(input.monthlyBudgetZar);
    if (budget !== undefined) bits.push(`budget ${formatZar(budget)} a month`);
  } else if (tool === "searchInsuranceQuotes") {
    const product = textValue(input.product);
    if (product) bits.push(`${titleWord(product)} cover`);
    const sum = finiteNumber(input.sumInsuredZar);
    if (sum !== undefined) bits.push(formatZar(sum));
    const age = finiteNumber(input.ageYears);
    if (age !== undefined) bits.push(`age ${age}`);
  } else if (tool === "calculateCreditOptions" || tool === "calculateHomeLoanOptions") {
    const principal = finiteNumber(input.principalZar);
    const months = finiteNumber(input.termMonths);
    if (principal !== undefined) bits.push(formatZar(principal));
    if (months !== undefined) bits.push(`over ${months} months`);
    if (bits.length === 0) {
      const product = textValue(input.product);
      if (product) bits.push(titleWord(product));
    }
  } else if (tool === "calculateCreditCardOptions") {
    const balance = finiteNumber(input.balanceZar);
    if (balance !== undefined) bits.push(`${formatZar(balance)} balance`);
    const payment = finiteNumber(input.monthlyPaymentZar);
    if (payment !== undefined) bits.push(`${formatZar(payment)} a month`);
  } else if (tool === "searchCreditCards") {
    const limit = finiteNumber(input.desiredLimitZar);
    if (limit !== undefined) bits.push(`limit ${formatZar(limit)}`);
    const product = textValue(input.product);
    if (product) bits.push(titleWord(product));
  }

  if (bits.length > 0) return bits.join(" · ");

  // Unknown tools still say what the call carried, never more than one short line.
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null || value === "") continue;
    const formatted = formatInputValue(key, value);
    if (formatted && formatted !== "-") return `${formatInputKey(key)} ${formatted}`.slice(0, 72);
  }
  return "";
}

function resultNoun(tool: string): string {
  if (tool === "searchMedicalPlans" || tool === "planMedicalYear") return "plan";
  if (tool === "searchInsuranceQuotes") return "quote";
  if (tool === "searchCreditCards") return "card";
  if (
    tool === "calculateCreditOptions" ||
    tool === "calculateHomeLoanOptions" ||
    tool === "calculateCreditCardOptions"
  )
    return "offer";
  return "result";
}

/** What a finished call returned, kept short for the detail panel. */
function describeOutput(tool: string, output: unknown): string | undefined {
  if (output === undefined || output === null) return undefined;
  if (typeof output === "string") {
    const trimmed = output.trim();
    return trimmed ? trimmed.slice(0, 1200) : undefined;
  }
  if (Array.isArray(output)) {
    const joined = output
      .map((item) => (typeof item === "string" ? item : JSON.stringify(item)))
      .join("\n");
    return joined ? joined.slice(0, 1200) : undefined;
  }
  if (isRecord(output)) {
    for (const key of ["options", "quotes", "results", "cards", "plans"]) {
      const list = output[key];
      if (Array.isArray(list)) {
        const count = list.length;
        const noun = resultNoun(tool);
        return `${count} ${count === 1 ? noun : `${noun}s`} returned`;
      }
    }
    for (const key of ["totalZar", "monthlyTotalZar", "total", "answer"]) {
      const value = output[key];
      if (typeof value === "number" || typeof value === "string") {
        return formatInputValue(key, value);
      }
    }
    try {
      return JSON.stringify(output, null, 2).slice(0, 1200);
    } catch {
      return undefined;
    }
  }
  return String(output);
}

function failureWord(errorText: string | undefined, state: string): string {
  if (state === "output-denied") return "denied";
  const text = (errorText ?? "").toLowerCase();
  if (/timeout|timed out|abort/.test(text)) return "timed out";
  if (/rate.?limit|429|quota/.test(text)) return "rate limited";
  if (/not found|404|missing/.test(text)) return "not found";
  return "failed";
}

function summarize(steps: TurnStep[]): string {
  const counts = new Map<string, number>();
  for (const step of steps) {
    if (step.status !== "done") continue;
    counts.set(step.tool, (counts.get(step.tool) ?? 0) + 1);
  }
  const phrases = [...counts.entries()].map(([tool, count]) => copyFor(tool).summary(count));
  const failed = steps.filter((step) => step.status === "failed").length;
  if (failed > 0) phrases.push(failed === 1 ? "1 check failed" : `${failed} checks failed`);
  if (phrases.length === 0) return "";
  const joined =
    phrases.length === 1
      ? phrases[0]
      : phrases.length === 2
        ? `${phrases[0]} and ${phrases[1]}`
        : `${phrases.slice(0, -1).join(", ")} and ${phrases[phrases.length - 1]}`;
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

/**
 * Read tool calls out of message parts in arrival order. While `pending`, a
 * call without an output is running; once the turn has settled, a call that
 * never produced an output reads as stopped instead of spinning forever.
 */
export function readTurnActivity(
  parts: readonly unknown[],
  options: { pending?: boolean } = {},
): TurnActivityModel {
  const pending = options.pending ?? false;
  const steps: TurnStep[] = [];
  let index = 0;

  for (const raw of parts) {
    if (!isRecord(raw)) continue;
    const type = typeof raw.type === "string" ? raw.type : "";
    let tool: string | undefined;
    if (type === "dynamic-tool" && typeof raw.toolName === "string") tool = raw.toolName;
    else if (type.startsWith("tool-")) tool = type.slice("tool-".length);
    if (!tool) continue;

    const id =
      typeof raw.toolCallId === "string" && raw.toolCallId ? raw.toolCallId : `${tool}-${index}`;
    index += 1;
    const copy = copyFor(tool);
    const state = typeof raw.state === "string" ? raw.state : "";
    let status: TurnStepStatus;
    let failure: string | undefined;
    if (state === "output-available") {
      status = "done";
    } else if (state === "output-error" || state === "output-denied") {
      status = "failed";
      failure = failureWord(typeof raw.errorText === "string" ? raw.errorText : undefined, state);
    } else if (pending) {
      status = "running";
    } else {
      status = "failed";
      failure = "stopped";
    }

    const outputText = status === "done" ? describeOutput(tool, raw.output) : undefined;
    steps.push({
      id,
      tool,
      kind: copy.kind,
      runningLabel: copy.running,
      pastLabel: copy.past,
      argument: argumentFor(tool, raw.input),
      status,
      ...(failure ? { failure } : {}),
      inputRows: inputRows(raw.input),
      ...(outputText ? { outputText } : {}),
    });
  }

  let running: TurnStep | null = null;
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    if (steps[i].status === "running") {
      running = steps[i];
      break;
    }
  }
  return {
    steps,
    running,
    active: running !== null,
    summary: summarize(steps),
    failedCount: steps.filter((step) => step.status === "failed").length,
  };
}
