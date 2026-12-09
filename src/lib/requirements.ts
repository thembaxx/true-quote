import { z } from "zod";
import { FIELD_IDS, FIELDS, declinedDetails, type FieldId, type ToolName } from "@/lib/intake";
import { tools } from "@/lib/tools";
import { providerQuoteFields } from "@/lib/providers";
import { isUnsupportedProductAsk, productsForText } from "@/lib/products";

/**
 * What a turn needs before it can be priced.
 *
 * The tool schemas are the contract. This module reads their required inputs,
 * maps each one to the intake control that can collect it, and reports what is
 * still missing from the person's own words. A provider or a schema can change
 * without touching the route or the system prompt.
 *
 * Server-only: it imports the tool implementations, never a client component.
 */

/** Tools that can produce a first answer. Follow-up tools are not gated. */
export const PRE_QUOTE_TOOLS = [
  "searchMedicalPlans",
  "searchInsuranceQuotes",
  "calculateCreditOptions",
  "calculateCreditCardOptions",
  "calculateHomeLoanOptions",
  "planMedicalYear",
  "planHousehold",
] as const satisfies readonly ToolName[];

type PreQuoteTool = (typeof PRE_QUOTE_TOOLS)[number];

/** The AI SDK wraps the Zod instance in a FlexibleSchema type; it is still Zod at runtime. */
const asZod = (schema: unknown): z.ZodType => schema as z.ZodType;

const TOOL_SCHEMAS: Record<PreQuoteTool, z.ZodType> = {
  searchMedicalPlans: asZod(tools.searchMedicalPlans.inputSchema),
  searchInsuranceQuotes: asZod(tools.searchInsuranceQuotes.inputSchema),
  calculateCreditOptions: asZod(tools.calculateCreditOptions.inputSchema),
  calculateCreditCardOptions: asZod(tools.calculateCreditCardOptions.inputSchema),
  calculateHomeLoanOptions: asZod(tools.calculateHomeLoanOptions.inputSchema),
  planMedicalYear: asZod(tools.planMedicalYear.inputSchema),
  planHousehold: asZod(tools.planHousehold.inputSchema),
};

/** The inputs a tool schema marks required. Refinements do not change this set. */
export function requiredInputs(tool: PreQuoteTool): string[] {
  const json = z.toJSONSchema(TOOL_SCHEMAS[tool], { io: "input" }) as { required?: string[] };
  return json.required ?? [];
}

export interface Requirement {
  /** Tool input key, exactly as the schema names it. */
  input: string;
  /** Intake control that collects it; null when nothing in the catalog can. */
  field: FieldId | null;
  /** Tools in this turn that need the input. */
  tools: readonly ToolName[];
}

/** Invert the field registry: one tool input maps back to one control. */
const FIELD_FOR_INPUT = new Map<string, FieldId>();
for (const field of Object.values(FIELDS)) {
  for (const mapping of field.toolMappings) {
    for (const tool of mapping.tools) {
      FIELD_FOR_INPUT.set(`${tool}:${mapping.input}`, field.id);
    }
  }
}

/** The union of required inputs for the tools in play, in schema order. */
export function requirementsForTools(selected: readonly ToolName[]): Requirement[] {
  const byInput = new Map<string, { input: string; field: FieldId | null; tools: ToolName[] }>();
  for (const tool of PRE_QUOTE_TOOLS) {
    if (!selected.includes(tool)) continue;
    for (const input of requiredInputs(tool)) {
      const existing = byInput.get(input);
      if (existing) {
        existing.tools.push(tool);
        continue;
      }
      byInput.set(input, {
        input,
        field: FIELD_FOR_INPUT.get(`${tool}:${input}`) ?? null,
        tools: [tool],
      });
    }
  }
  return [...byInput.values()];
}

/* -------------------------------------------------------------------------- */
/* Intent                                                                      */
/* -------------------------------------------------------------------------- */

const HOUSEHOLD = /\b(household|everything|all together|combined)\b/;

/** Annual-cost intent over medical aid ("cost over a whole year"). */
const ANNUAL_MEDICAL =
  /\b(annual|whole year|twelve months|full year|year of care|cost of the year)\b/i;

/**
 * Which pricing tools the person's own words point at, from the product
 * registry: specific products win their spans, so "home loan" prices as a
 * bond and "credit card" as revolving credit, never as a personal loan.
 */
export function toolsForText(text: string): ToolName[] {
  const selected: ToolName[] = [];
  for (const product of productsForText(text)) {
    if (!selected.includes(product.tool)) selected.push(product.tool);
  }
  if (HOUSEHOLD.test(text.toLowerCase())) selected.push("planHousehold");
  // Annual intent is a view over the medical tool, not a product of its
  // own in the registry, so it joins the medical selection here the same
  // way the household total joins above.
  if (
    ANNUAL_MEDICAL.test(text) &&
    selected.includes("searchMedicalPlans") &&
    !selected.includes("planMedicalYear")
  ) {
    selected.push("planMedicalYear");
  }
  return selected;
}

/**
 * Only a pricing request gets the guard. A conceptual question about a plan is
 * answered in prose and must never be turned into a form.
 */
function isPricingRequest(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /\b(compare|quote|quotes|cheapest|price|pricing|cost|premium|options?|how much|afford|looking for|need)\b/.test(
      lower,
    ) ||
    /\b(my|me|i|we|our|family)\b/.test(lower) ||
    /\bfor\s+(?:r\s?)?\d/i.test(lower) ||
    // A rand amount plus a borrowing product is a request for a figure, even when
    // no other pricing word appears, as in "Car loan for a R300 000 car".
    (RAND_AMOUNT.test(text) &&
      productsForText(text).some(
        (product) => product.category === "credit" || product.id === "phone-insurance",
      ))
  );
}

/* -------------------------------------------------------------------------- */
/* Evidence                                                                    */
/* -------------------------------------------------------------------------- */

const AGE_EVIDENCE = [
  /\b(?:1[89]|[2-9]\d|100)\s*[-\s]?\s*(?:year|yr)s?(?:\s*old)?\b/i,
  /\b(?:i\s*am|i'm|im|aged|age)\s*(?:1[89]|[2-9]\d|100)\b/i,
  /\b(?:19|20)\d{2}-\d{2}-\d{2}\b/,
  /\b(?:born|dob|date of birth)\b/i,
  /\bmainMemberAge\s*[:=]\s*\d+/i,
];

const ADULT_EVIDENCE = [
  /\b(?:\d+|one|two|three|four|five|six)\s*adults?\b/i,
  /\badults?\s*[:=]\s*\d+/i,
  /\b(?:single|just me|only me)\b/i,
];

const CHILD_EVIDENCE = [
  /\b(?:\d+|no|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b[^.\n]{0,24}\b(?:child|children|kid|kids|dependant|dependent)s?\b/i,
  /\b(?:child|children|kid|kids|dependant|dependent)s?\b[^.\n]{0,24}\b(?:\d+|none|no|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/i,
  /\bchildren\s*[:=]\s*\d+/i,
  /\b(?:single|childless|no dependants?|no dependents?)\b/i,
];

const RAND_AMOUNT = /\b(?:R\s?)?\d{1,3}(?:[\s,]\d{3})+\b|\bR\s?\d{4,}\b|\b\d{4,}\b/i;
const TERM_EVIDENCE = /\b\d+\s*(?:months?|years?)\b|\bterm\b/i;

const COUNT_WORDS: Record<string, number> = {
  no: 0,
  none: 0,
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

const CHILD_NOUN = /\b(?:child|children|kid|kids|dependant|dependent)s?\b/i;
const NUMBER_WORD = /\b(\d+|no|none|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/gi;

function wordToNumber(raw: string): number | null {
  const word = raw.toLowerCase();
  if (word in COUNT_WORDS) return COUNT_WORDS[word];
  const value = Number(word);
  return Number.isFinite(value) ? value : null;
}

/**
 * The count word nearest a noun, looking just before it first and just after it
 * second. "1 adult with no children" reads as zero children, not one.
 */
function nearestCount(text: string, noun: RegExp): number | null {
  const match = noun.exec(text);
  if (!match) return null;
  const before = text.slice(Math.max(0, match.index - 24), match.index);
  const after = text.slice(match.index + match[0].length, match.index + match[0].length + 24);
  const beforeCounts = [...before.matchAll(NUMBER_WORD)];
  if (beforeCounts.length > 0) return wordToNumber(beforeCounts[beforeCounts.length - 1][1]);
  const afterMatch = after.match(NUMBER_WORD);
  // A global match returns whole matches only, so read the number itself.
  return afterMatch ? wordToNumber(afterMatch[0]) : null;
}

/** How many children the message states, or null when it only hints at some. */
export function statedChildCount(text: string): number | null {
  if (/\b(?:childless|no dependants?|no dependents?)\b/i.test(text)) return 0;
  return nearestCount(text, CHILD_NOUN);
}

/**
 * How one field can appear in the person's words. This is extraction, not the
 * decision: the decision is which required inputs remain after it.
 */
const EVIDENCE: Partial<Record<FieldId, readonly RegExp[]>> = {
  dateOfBirth: AGE_EVIDENCE,
  children: CHILD_EVIDENCE,
  adults: ADULT_EVIDENCE,
  childAges: [/\bchild ages?\b/i],
  creditableCoverYears: [/\b(?:years? of )?(?:scheme|medical aid|medical scheme) cover\b/i],
  monthlyIncome: [RAND_AMOUNT, /\bbudget\b/i, /\bincome\b/i],
  sumInsured: [RAND_AMOUNT, /\d+(?:\.\d+)?\s*million\b/i],
  loanAmount: [RAND_AMOUNT, /\d+(?:\.\d+)?\s*million\b/i],
  loanTerm: [TERM_EVIDENCE],
  cardBalance: [RAND_AMOUNT, /\d+(?:\.\d+)?\s*million\b/i],
  cardPayment: [
    RAND_AMOUNT,
    /\bmonthly payment\b/i,
    /\bpay(?:ing)?\b[^.]{0,24}\b(?:a|per) month\b/i,
  ],
};

/** The fields the message already supplies, read from its wording. */
export function knownFields(text: string): Set<FieldId> {
  const known = new Set<FieldId>();
  for (const [id, patterns] of Object.entries(EVIDENCE) as [FieldId, readonly RegExp[]][]) {
    if (patterns.some((pattern) => pattern.test(text))) known.add(id);
  }
  return known;
}

/**
 * The required fields a turn has not supplied.
 *
 * Dependent follow-ups stay here rather than in the schemas: the engines price
 * extra adults and child ages, so once a medical card is needed the counts add
 * their age steps. A false positive only asks an extra question; a false
 * negative would put a made-up figure on the desk.
 */
export function missingFields(selected: readonly ToolName[], text: string): FieldId[] {
  const known = knownFields(text);
  const missing = new Set<FieldId>();

  for (const requirement of requirementsForTools(selected)) {
    if (requirement.field && !known.has(requirement.field)) missing.add(requirement.field);
  }
  for (const field of providerQuoteFields(text)) {
    if (!known.has(field)) missing.add(field);
  }

  // Age is optional in the insurance schema because phone premiums do not
  // depend on it; every other insurance product still needs a date of birth
  // before it can be priced honestly (over-60 surcharges, life pricing).
  if (selected.includes("searchInsuranceQuotes") && !known.has("dateOfBirth")) {
    const insuranceProducts = productsForText(text).filter(
      (product) => product.category === "insurance",
    );
    const needsAge =
      insuranceProducts.length === 0 ||
      insuranceProducts.some((product) => product.insuranceProduct !== "phone");
    if (needsAge) missing.add("dateOfBirth");
  }

  const medical =
    selected.includes("searchMedicalPlans") ||
    selected.includes("planMedicalYear") ||
    selected.includes("planHousehold");

  if (missing.size > 0 && medical) {
    if (!known.has("adults")) missing.add("adults");
    // A child-age step is hidden by the card when there are no children, so it can
    // be requested up front; when the count is known to be zero it is not asked.
    const childrenKnown = statedChildCount(text);
    if (!known.has("children") || childrenKnown === null || childrenKnown > 0) {
      missing.add("childAges");
    }
  }

  return FIELD_IDS.filter((id) => missing.has(id));
}

/**
 * The guard the route runs on every turn. A decline is not a pricing request:
 * it never repeats the card and never forces a tool.
 */
export function missingRequiredDetails(text: string): FieldId[] {
  // An unsupported product is refused by the route, never intake-gated into
  // a neighbouring product's form.
  if (isUnsupportedProductAsk(text)) return [];
  const selected = toolsForText(text);
  if (selected.length === 0) return [];
  if (declinedDetails(text)) return [];
  if (!isPricingRequest(text)) return [];
  return missingFields(selected, text);
}
