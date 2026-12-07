import { isToolUIPart, type UIMessage } from "ai";
import { formatZar } from "@/lib/engine/money";

/**
 * The working notes shown while a turn is still being priced.
 *
 * Every line here describes a real step of a tool in src/lib/tools.ts over the
 * indicative 2025 tables. Nothing claims a live regulator query or a broker ping,
 * because neither happens: the copy is the same promise the cards keep.
 */

export type AuditToolName =
  | "searchMedicalPlans"
  | "searchInsuranceQuotes"
  | "calculateCreditOptions"
  | "simulateOutOfPocket"
  | "planMedicalYear"
  | "planHousehold";

export interface AuditInput {
  mainMemberAge?: number;
  children?: number;
  maxMonthlyBudgetZar?: number;
  monthlyBudgetZar?: number;
  product?: string;
  sumInsuredZar?: number;
  ageYears?: number;
  principalZar?: number;
  termMonths?: number;
  planId?: string;
  scenario?: string;
  gpVisitsPerYear?: number;
  specialistVisitsPerYear?: number;
  insurance?: { product?: string; sumInsuredZar?: number; ageYears?: number };
  loan?: { principalZar?: number; termMonths?: number };
}

export interface AuditStep {
  id: string;
  label: string;
  detail: string;
  tag?: string;
}

export type AuditCallState = "streaming" | "running" | "done" | "failed";

export interface AuditCall {
  id: string;
  tool: AuditToolName;
  title: string;
  state: AuditCallState;
  input: AuditInput;
  summary: string;
  steps: AuditStep[];
}

export const TOOL_TITLES: Record<AuditToolName, string> = {
  searchMedicalPlans: "Medical scheme check",
  searchInsuranceQuotes: "Short-term cover check",
  calculateCreditOptions: "Cost of credit check",
  simulateOutOfPocket: "Benefit simulation",
  planMedicalYear: "Twelve-month medical cost",
  planHousehold: "Household total",
};

const PRODUCT_LABELS: Record<string, string> = {
  car: "Car cover",
  building: "Building cover",
  contents: "Contents cover",
  life: "Life cover",
};

const SCENARIO_LABELS: Record<string, string> = {
  gp_visit: "a GP visit",
  specialist: "a specialist visit",
  day_surgery: "day surgery",
  hospital_admission: "a hospital admission",
  chronic_medication: "a month of chronic medication",
};

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const money = (value: unknown): string | null => (isNumber(value) ? formatZar(value) : null);

const count = (value: unknown, one: string, many: string): string | null => {
  if (!isNumber(value)) return null;
  const rounded = Math.round(value);
  return `${rounded} ${rounded === 1 ? one : many}`;
};

const childPhrase = (value: unknown): string | null => {
  if (!isNumber(value)) return null;
  const rounded = Math.round(value);
  if (rounded === 0) return "no child dependants";
  return `${rounded} ${rounded === 1 ? "child" : "children"}`;
};

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value.trim() : null;

function scenarioLabel(value: unknown): string | null {
  const scenario = text(value);
  if (!scenario) return null;
  return SCENARIO_LABELS[scenario] ?? scenario;
}

/** "Age 40 · 2 children · R3 500 a month", dropping the parts that have not streamed yet. */
function join(parts: Array<string | null>): string {
  return parts.filter((part): part is string => Boolean(part)).join(" · ");
}

function sentence(parts: Array<string | null>, fallback: string): string {
  return `${join(parts) || fallback}.`;
}

function householdSummary(input: AuditInput, budget: unknown): string {
  return join([
    isNumber(input.mainMemberAge) ? `Age ${Math.round(input.mainMemberAge)}` : null,
    childPhrase(input.children),
    money(budget) ? `${money(budget)} a month` : null,
  ]);
}

function medicalSummary(input: AuditInput): string {
  return householdSummary(input, input.maxMonthlyBudgetZar);
}

function insuranceSummary(input: AuditInput): string {
  const product = text(input.product);
  return join([
    product ? (PRODUCT_LABELS[product] ?? product) : null,
    money(input.sumInsuredZar) ? `${money(input.sumInsuredZar)} cover` : null,
    isNumber(input.ageYears) ? `Age ${Math.round(input.ageYears)}` : null,
    money(input.maxMonthlyBudgetZar) ? `${money(input.maxMonthlyBudgetZar)} a month` : null,
  ]);
}

function creditSummary(input: AuditInput): string {
  return join([
    money(input.principalZar),
    count(input.termMonths, "month", "months"),
    money(input.monthlyBudgetZar) ? `${money(input.monthlyBudgetZar)} a month` : null,
  ]);
}

export function auditSummary(tool: AuditToolName, input: AuditInput): string {
  switch (tool) {
    case "searchMedicalPlans":
      return medicalSummary(input);
    case "searchInsuranceQuotes":
      return insuranceSummary(input);
    case "calculateCreditOptions":
      return creditSummary(input);
    case "simulateOutOfPocket": {
      const scenario = scenarioLabel(input.scenario);
      return join([text(input.planId), scenario ? `Scenario: ${scenario}` : null]);
    }
    case "planMedicalYear":
      return join([
        isNumber(input.mainMemberAge) ? `Age ${Math.round(input.mainMemberAge)}` : null,
        childPhrase(input.children),
        isNumber(input.gpVisitsPerYear) ? `${Math.round(input.gpVisitsPerYear)} GP visits` : null,
        isNumber(input.specialistVisitsPerYear)
          ? `${Math.round(input.specialistVisitsPerYear)} specialist visits`
          : null,
      ]);
    case "planHousehold": {
      const categories = ["Medical aid"];
      if (input.insurance) categories.push("insurance");
      if (input.loan) categories.push("loan");
      return join([householdSummary(input, input.monthlyBudgetZar), categories.join(" + ")]);
    }
  }
}

export function auditStepsFor(tool: AuditToolName, input: AuditInput): AuditStep[] {
  switch (tool) {
    case "searchMedicalPlans":
      return [
        {
          id: "tariff",
          tag: "2025 rates",
          label: "Pricing the indicative 2025 rate tables",
          detail: sentence(
            [
              isNumber(input.mainMemberAge)
                ? `Main member aged ${Math.round(input.mainMemberAge)}`
                : "Reading the main member's age",
              childPhrase(input.children),
              isNumber(input.children) && input.children > 0 ? "each at the child rate" : null,
            ],
            "Reading the household's details",
          ),
        },
        {
          id: "loading",
          tag: "Age loading",
          label: "Applying age loading and child rates",
          detail: "×0.85 under 35, ×1.3 from 55. Indicative premiums, before underwriting.",
        },
        {
          id: "catch",
          tag: "Fine print",
          label: "Keeping each plan's catch on the card",
          detail:
            "Co-payments, waiting periods and network rules are copied from the plan, not buried in a PDF.",
        },
      ];

    case "searchInsuranceQuotes":
      return [
        {
          id: "rate-card",
          tag: "2025 rates",
          label: "Pricing the rate card per R1 000 of cover",
          detail: sentence(
            [
              money(input.sumInsuredZar)
                ? `${money(input.sumInsuredZar)} of cover`
                : "Reading the sum insured",
              isNumber(input.ageYears) ? `age ${Math.round(input.ageYears)}` : null,
            ],
            "Reading the cover and age",
          ),
        },
        {
          id: "minimum",
          tag: "Minimum",
          label: "Applying the plan minimum and the age surcharge",
          detail:
            "The minimum monthly premium wins on small cover. The over-60 surcharge starts at 61.",
        },
        {
          id: "exclusions",
          tag: "Fine print",
          label: "Copying the excess and the exclusions",
          detail: "Excess, write-off basis and tracker or theft clauses stay visible on the card.",
        },
      ];

    case "calculateCreditOptions":
      return [
        {
          id: "nca",
          tag: "NCA caps",
          label: "Applying the NCA fee ceilings",
          detail:
            "Initiation fee capped at R1 208 and the monthly service fee at R69, whatever the lender quotes.",
        },
        {
          id: "amortise",
          tag: "Credit life",
          label: "Amortising the loan",
          detail:
            join([
              money(input.principalZar)
                ? `${money(input.principalZar)} principal`
                : "Reading the principal",
              count(input.termMonths, "month", "months"),
            ]) + ". Credit life is 0.06% of principal a month.",
        },
        {
          id: "total",
          tag: "Cost of credit",
          label: "Totalling the real cost of credit",
          detail:
            "Instalment, fees and credit life together, before an NCA affordability assessment.",
        },
      ];

    case "simulateOutOfPocket": {
      const scenario = scenarioLabel(input.scenario);
      return [
        {
          id: "cover",
          tag: "Benefit",
          label: "Reading the plan's cover for this event",
          detail: text(input.planId) ? `Plan ${input.planId}.` : "Reading the chosen plan.",
        },
        {
          id: "benchmark",
          tag: "Benchmark",
          label: "Pricing the benchmark event",
          detail: scenario
            ? `Using the typical cost of ${scenario}.`
            : "Reading the healthcare scenario.",
        },
        {
          id: "split",
          tag: "Your share",
          label: "Splitting the bill between the scheme and you",
          detail: "Benchmark costs, not a quote for your specific treatment.",
        },
      ];
    }

    case "planMedicalYear":
      return [
        {
          id: "premiums",
          tag: "12 months",
          label: "Pricing twelve months of premiums",
          detail: sentence(
            [
              isNumber(input.mainMemberAge)
                ? `Main member aged ${Math.round(input.mainMemberAge)}`
                : null,
              childPhrase(input.children),
            ],
            "Reading the household's details",
          ),
        },
        {
          id: "care-gap",
          tag: "Care gap",
          label: "Adding the expected out-of-pocket year",
          detail:
            join([
              isNumber(input.gpVisitsPerYear)
                ? `${Math.round(input.gpVisitsPerYear)} GP visits`
                : "Default GP visits",
              isNumber(input.specialistVisitsPerYear)
                ? `${Math.round(input.specialistVisitsPerYear)} specialist visits`
                : null,
              "chronic medication each month",
            ]) + ".",
        },
        {
          id: "rank",
          tag: "Annual total",
          label: "Ranking plans by the annual total",
          detail: "Premium plus care gap, cheapest year first. Indicative, not a locked price.",
        },
      ];

    case "planHousehold":
      return [
        {
          id: "categories",
          tag: "One total",
          label: "Pricing each category the household carries",
          detail:
            "Medical aid always. Insurance and the loan are added only when they were supplied.",
        },
        {
          id: "cheapest",
          tag: "Cheapest line",
          label: "Taking the cheapest option in each category",
          detail:
            "Each line is the cheapest result its own search tool returned over the 2025 tables.",
        },
        {
          id: "sum",
          tag: "Budget",
          label: "Adding the lines into one monthly total",
          detail: money(input.monthlyBudgetZar)
            ? `Measured against ${money(input.monthlyBudgetZar)} a month, with the gap shown after the total.`
            : "Reading the household's monthly budget.",
        },
      ];
  }
}

const TOOL_NAMES = new Set(Object.keys(TOOL_TITLES));

export const WAITING_STEPS: AuditStep[] = [
  {
    id: "read-intent",
    tag: "Intent",
    label: "Reading your question",
    detail: "Matching it to the medical, insurance and credit rate tables.",
  },
  {
    id: "pick-check",
    tag: "Scope",
    label: "Choosing the checks that can price it",
    detail: "Premiums, excess and NCA fees only where they apply.",
  },
];

function stateOf(state: string): AuditCallState {
  if (state === "output-available") return "done";
  if (state === "output-error") return "failed";
  if (state === "input-available") return "running";
  return "streaming";
}

/**
 * Reads the tool calls in one assistant turn. A call appears as soon as the model starts
 * writing its input, so the Rand figures in the feed are the values actually streaming
 * in, not a scripted walk-through.
 */
export function readAuditCalls(message: UIMessage | null | undefined): AuditCall[] {
  if (!message) return [];

  const calls: AuditCall[] = [];
  for (const part of message.parts) {
    if (!isToolUIPart(part)) continue;

    const tool = part.type.slice("tool-".length);
    if (!TOOL_NAMES.has(tool)) continue;

    const input = (part.input ?? {}) as unknown as AuditInput;
    const name = tool as AuditToolName;
    calls.push({
      id: part.toolCallId,
      tool: name,
      title: TOOL_TITLES[name],
      state: stateOf(part.state),
      input,
      summary: auditSummary(name, input),
      steps: auditStepsFor(name, input),
    });
  }
  return calls;
}
