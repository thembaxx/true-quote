import "@/lib/zod-jitless";
import { z } from "zod";
import {
  FIELD_IDS,
  FIELDS,
  declinedDetails,
  mergeStatedDetails,
  statedChildCount,
  statedDetailsFromText,
  type FieldId,
  type StatedDetails,
  type ToolName,
} from "@/lib/intake";
import { tools } from "@/lib/tools";
import { providerQuoteFields, providersInText } from "@/lib/providers";
import {
  INSURANCE_PRODUCTS,
  broadComparison,
  isUnregisteredKindAsk,
  isUnsupportedProductAsk,
  quoteChecks,
  productsForText,
} from "@/lib/products";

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
  "searchCreditCards",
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
  searchCreditCards: asZod(tools.searchCreditCards.inputSchema),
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

/**
 * Household-total intent needs a total being asked for, not the bare word:
 * "household goods" is a contents ask, while "everything cost", "combined
 * monthly total" and a "household:" list are the combined picture.
 */
const HOUSEHOLD_INTENT =
  /\b(?:everything|all together|combined|household)\b[^.\n]{0,60}\b(?:cost|total|pay|spend|monthly|per month|a month)\b|\b(?:cost|total)\b[^.\n]{0,40}\b(?:everything|all together|combined|household)\b|\bhousehold\s*[:\-]/i;

/** Annual-cost intent over medical aid ("cost over a whole year"). */
const ANNUAL_MEDICAL =
  /\b(annual|whole year|twelve months|full year|year of care|cost of the year)\b/i;

/**
 * Which pricing tools the person's own words point at, from the product
 * registry: specific products win their spans, so "home loan" prices as a
 * bond and "credit card" as revolving credit, never as a personal loan.
 */
/**
 * A healthcare-scenario ask ("what would a GP visit cost on Bonitas…") prices
 * through the medical search first, so it joins that selection for gating:
 * without counts the model would otherwise invent them for the search.
 */
const STRONG_SCENARIO =
  /\b(?:gp visit|doctor'?s visit|specialist visit|day surgery|day clinic|hospital admission|chronic medication)\b/i;
const WEAK_SCENARIO = /\bout[- ]of[- ]pocket\b/i;

/**
 * A credit card ask can want two different things: a card at a wanted limit
 * ("credit card for R5 000"), or settling a balance already owed ("I owe
 * R5 000, paying R1 000 a month"). Owing, settling or a stated balance, or
 * two amounts with a payment being made, mark the payoff ask; every other
 * card ask is the limit search. The two tools are never substituted.
 */
const PAYOFF_CONTEXT = /\b(?:owe|owing|owed|outstanding|settl\w+|pay off|paying off|balance)\b/i;
const PAYMENT_CONTEXT = /\bpay(?:ing)?\b[^.]{0,30}\b(?:a|per) month\b|\bmonthly payment\b/i;

export function isCardPayoffAsk(text: string): boolean {
  if (PAYOFF_CONTEXT.test(text)) return true;
  if (!PAYMENT_CONTEXT.test(text)) return false;
  const amounts = text.matchAll(/(?:R\s?\d{1,3}(?:[\s,]\d{3})+|R\s?\d{4,}|\d{4,})/gi);
  return [...amounts].length >= 2;
}

export function toolsForText(text: string): ToolName[] {
  const selected: ToolName[] = [];
  const products = productsForText(text);
  for (const product of products) {
    if (!selected.includes(product.tool)) selected.push(product.tool);
  }
  // The credit card product searches by wanted limit by default; a payoff
  // ask (a balance owed, a fixed amount being paid) takes its place.
  const cardIndex = selected.indexOf("searchCreditCards");
  if (cardIndex >= 0 && isCardPayoffAsk(text)) {
    selected[cardIndex] = "calculateCreditCardOptions";
  }
  const medicalContext =
    selected.includes("searchMedicalPlans") ||
    products.some((product) => product.category === "medical") ||
    providersInText(text).length > 0;
  if (
    !selected.includes("searchMedicalPlans") &&
    (STRONG_SCENARIO.test(text) || (WEAK_SCENARIO.test(text) && medicalContext))
  ) {
    selected.push("searchMedicalPlans");
  }
  if (HOUSEHOLD_INTENT.test(text)) selected.push("planHousehold");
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
/**
 * A bare insurance ask: the product named and nothing else that would make it
 * a statement ("I have car insurance") or a conceptual question ("what is
 * car insurance"). Those are gated by isConceptualOnly/declinedDetails before
 * this runs, so only a genuine pricing request reaches here. Anchored so a
 * clause ("car insurance for my dog") is not mistaken for a bare ask.
 */
const BARE_INSURANCE_ASK =
  /^(?:(?:cheap(?:est)?|cheaper|best|affordable|most affordable|good|fair|quick|fast)\s+)?(?:(?:car|vehicle|auto|motor|home|building|house|contents|life|term|phone|cellphone|gadget)\s+)?(?:insurance|cover|insured|insuring)\b\s*(?:quotes?|quotations?|now|please|asap)?\s*$/i;

/**
 * The specific insurance product the person's words name, if any. Generic
 * "insurance" and an unregistered kind return undefined so the caller asks
 * which kind instead of guessing. A submitted card line `- product: car` is
 * the chosen value and counts as named.
 */
export function namedInsuranceProduct(
  text: string,
  evidenceTexts?: readonly string[],
): string | undefined {
  const sources = evidenceTexts?.length ? [...evidenceTexts, text] : [text];
  for (const source of sources) {
    const chosen = /^\s*-\s*product\s*:\s*([a-z]+)\s*$/im.exec(source);
    if (chosen && (INSURANCE_PRODUCTS as readonly string[]).includes(chosen[1])) return chosen[1];
  }
  const specific = productsForText(text).find(
    (product) => product.insuranceProduct !== undefined && product.id !== "generic-insurance",
  );
  return specific?.insuranceProduct;
}

function isPricingRequest(text: string): boolean {
  const lower = text.toLowerCase();
  const ask = text
    .split("\n\nProfile: ")[0]
    .trim()
    .replace(/[.!?]+$/, "");
  if (BARE_INSURANCE_ASK.test(ask)) return true;
  if (
    /^(?:personal loans?|home loans?|credit cards?|hospital[- ]only medical aid|saver medical aid|hospital plans?)$/i.test(
      ask,
    )
  )
    return true;
  return (
    /\b(compare|quote|quotes|cheapest|price|pricing|cost|premium|options?|how much|afford|looking for|need|vergelyk|goedkoopste|qhathanisa)\b/.test(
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

// A labelled birth date counts through the extraction in intake.ts, which
// parses the value; "born in 1990" alone states no exact date, so it is
// asked for rather than marked known with nothing to price from.
const AGE_EVIDENCE = [
  /\b(?:1[89]|[2-9]\d|100)\s*[-\s]?\s*(?:year|yr)s?(?:\s*old)?\b/i,
  /\b(?:i\s*am|i'm|im|aged|age)\s*(?:1[89]|[2-9]\d|100)\b/i,
  /\b(?:19|20)\d{2}-\d{2}-\d{2}\b/,
  /\bmainMemberAge\s*[:=]\s*\d+/i,
];

// A bare four-digit year inside a date ("1986-01-15") is not an amount: the
// bare-number alternative refuses digit/hyphen/slash neighbours.
const RAND_AMOUNT = /(?:^|[^\d/-])(?:R\s?\d{1,3}(?:[\s,]\d{3})+|R\s?\d{4,}|\d{4,})(?![\d/-])/i;
const TERM_EVIDENCE = /\b\d+\s*(?:months?|years?)\b|\bterm\b/i;

// The count readers live in intake.ts beside the stated-details extraction
// that shares them, so the gate and the client seed from one reading.
export { statedChildCount };

/**
 * How one amount-like field can appear in the person's words. Counts and
 * child ages are deliberately absent: loose patterns for them also match
 * ranges, hedges and adult dependants, so only the mention extraction in
 * intake.ts may supply those fields. This is extraction, not the decision:
 * the decision is which required inputs remain after it.
 */
const EVIDENCE: Partial<Record<FieldId, readonly RegExp[]>> = {
  dateOfBirth: AGE_EVIDENCE,
  creditableCoverYears: [/\b(?:years? of )?(?:scheme|medical aid|medical scheme) cover\b/i],
  monthlyIncome: [RAND_AMOUNT, /\bbudget\b/i, /\bincome\b/i],
  sumInsured: [RAND_AMOUNT, /\d+(?:\.\d+)?\s*million\b/i],
  loanAmount: [RAND_AMOUNT, /\d+(?:\.\d+)?\s*million\b/i],
  loanTerm: [TERM_EVIDENCE],
  cardBalance: [RAND_AMOUNT, /\d+(?:\.\d+)?\s*million\b/i],
  // A bare amount is never payment evidence: one figure cannot satisfy both
  // the balance and the payment, or "credit card for R5 000" would price a
  // payoff nobody stated. The payment needs its own words.
  cardPayment: [
    /\bmonthly payment\b/i,
    /\bpay(?:ing)?\b[^.]{0,24}\b(?:a|per) month\b/i,
    /R\s?\d[^.]{0,24}\b(?:per month|a month|monthly)\b/i,
  ],
  cardLimit: [RAND_AMOUNT, /\d+(?:\.\d+)?\s*million\b/i],
};

/** Mark every field a structured stated reading supplies as known. */
function addStatedToKnown(known: Set<FieldId>, stated: StatedDetails): void {
  if (stated.adults !== undefined) known.add("adults");
  if (stated.children !== undefined) known.add("children");
  if (stated.childAges !== undefined) known.add("childAges");
  if (stated.dateOfBirth !== undefined || stated.ageYears !== undefined) known.add("dateOfBirth");
  if (stated.creditableCoverYears !== undefined) known.add("creditableCoverYears");
  if (stated.province !== undefined) known.add("province");
}

/** Keys the intake card emits as "- key: value" (composeDetailsMessage),
 * mapped to the intake field they satisfy. A submitted card line marks its
 * field known so the gate never re-asks what the person just answered: the
 * loose evidence patterns never read a "termMonths:" line, and card lines use
 * tool-input names (principalZar, balanceZar, …) not field ids. */
const SUBMITTED_KEY_FIELD: Record<string, { field: FieldId; valid: (rest: string) => boolean }> = {
  product: {
    field: "insuranceProduct",
    valid: (rest) => INSURANCE_PRODUCTS.includes(rest.trim() as never),
  },
  sumInsuredZar: { field: "sumInsured", valid: amountPresent },
  principalZar: { field: "loanAmount", valid: amountPresent },
  termMonths: {
    field: "loanTerm",
    valid: (rest) => {
      const value = Number.parseInt(rest.trim(), 10);
      return Number.isFinite(value) && value > 0;
    },
  },
  balanceZar: { field: "cardBalance", valid: amountPresent },
  monthlyPaymentZar: { field: "cardPayment", valid: amountPresent },
  desiredLimitZar: { field: "cardLimit", valid: amountPresent },
  monthlyIncomeZar: { field: "monthlyIncome", valid: amountPresent },
  chronicMonthlyZar: { field: "chronicSpend", valid: amountPresent },
  selfEmployed: { field: "selfEmployed", valid: () => true },
};

/** Whether the rest of a submitted card line carries a positive rand amount.
 * More permissive than RAND_AMOUNT: small amounts such as R800 are amounts too. */
function amountPresent(rest: string): boolean {
  const m = /R?\s?(\d[\d\s,]*)/.exec(rest);
  if (!m) return false;
  const raw = m[1].replace(/[\s,]/g, "");
  const value = Number(raw);
  return Number.isFinite(value) && value > 0;
}

function submittedKnown(text: string): Set<FieldId> {
  const known = new Set<FieldId>();
  if (!text.trimStart().startsWith("Details from the intake card:")) return known;
  for (const line of text.split("\n")) {
    const match = /^\s*-\s*([A-Za-z]+)\s*:\s*(.+)$/.exec(line.trim());
    if (!match) continue;
    const [, key, rest] = match;
    const mapping = SUBMITTED_KEY_FIELD[key];
    if (mapping && mapping.valid(rest)) known.add(mapping.field);
  }
  return known;
}

/** The fields the message already supplies, read from its wording. */
export function knownFields(text: string): Set<FieldId> {
  const known = new Set<FieldId>();
  for (const [id, patterns] of Object.entries(EVIDENCE) as [FieldId, readonly RegExp[]][]) {
    if (patterns.some((pattern) => pattern.test(text))) known.add(id);
  }
  // A named insurance product supplies the product the engine needs, so the
  // gate does not re-ask it when the person already said "car insurance".
  const named = namedInsuranceProduct(text);
  if (named !== undefined) known.add("insuranceProduct");
  // The structured extraction is stricter than the evidence patterns: a count
  // or a complete child-age list read from the words supplies its field even
  // when the looser patterns above would miss it ("children aged 7 and 9").
  addStatedToKnown(known, statedDetailsFromText(text));
  return known;
}

/**
 * The required fields a turn has not supplied.
 *
 * Dependent follow-ups stay here rather than in the schemas: the engines price
 * extra adults and child ages, so a medical turn needs the adult count and,
 * when there are children, their ages. Both are read from the person's words
 * first: a stated value is never asked again, and an unstated child age is
 * asked (the step is skippable) rather than left for the model to invent.
 * A false positive only asks an extra question; a false negative would put
 * a made-up figure on the desk.
 */
export function missingFields(
  selected: readonly ToolName[],
  text: string,
  evidenceTexts?: readonly string[],
): FieldId[] {
  // Earlier turns in the same conversation are evidence too, latest winning
  // per field: a follow-up that changes the child count supersedes the first
  // ask, and fields it never mentions carry over instead of being re-asked.
  // Amount evidence unions across turns; counts come only from the merged
  // stated reading, never from a looser pattern in an earlier turn.
  const evidence = evidenceTexts?.length ? evidenceTexts : [text];
  const known = new Set<FieldId>();
  for (const evidenceText of [...evidence, text]) {
    for (const field of knownFields(evidenceText)) known.add(field);
    for (const field of submittedKnown(evidenceText)) known.add(field);
  }
  const stated = mergeStatedDetails(evidence);
  addStatedToKnown(known, stated);
  // A count the merged reading deliberately leaves unstated (a range, a
  // hedge) must not be resurrected by a single turn's looser reading.
  if (stated.adults === undefined) known.delete("adults");
  if (stated.children === undefined) known.delete("children");
  if (stated.childAges === undefined) known.delete("childAges");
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
      insuranceProducts.length === 0
        ? namedInsuranceProduct(text) !== "phone"
        : insuranceProducts.some((product) => product.insuranceProduct !== "phone");
    if (needsAge) missing.add("dateOfBirth");
  }

  const medical =
    selected.includes("searchMedicalPlans") ||
    selected.includes("planMedicalYear") ||
    selected.includes("planHousehold");

  if (medical) {
    if (!known.has("adults")) missing.add("adults");
    // Child ages move the premium (a dependant at the scheme's child age pays
    // the adult rate), so they are asked whenever children are on the cover
    // and their ages were not stated. A count not yet given keeps the step
    // too: the card hides it until the count says it applies. On a submitted
    // details turn the step already had its chance and was skipped or left
    // because every child pays the child rate, so it is not asked again.
    const submittedDetails = text.trimStart().startsWith("Details from the intake card:");
    const childrenCount = stated.children ?? statedChildCount(text);
    if (
      !submittedDetails &&
      stated.childAges === undefined &&
      (childrenCount === null || childrenCount > 0)
    ) {
      missing.add("childAges");
    }
  }

  return FIELD_IDS.filter((id) => missing.has(id));
}

/**
 * An explanatory question ("Explain how medical aid works for 2 adults…") is
 * not a pricing request, even when it mentions counts. A strong pricing verb
 * anywhere in the turn still makes it one ("Explain the cost of…").
 */
const CONCEPTUAL_QUESTION =
  /\b(?:explain|describe|how does|how do|how is|how are|what is|what are|what does|what do|what's|tell me about)\b/i;
const STRONG_PRICING =
  /\b(?:compare|cheapest|quote|quotes|price|pricing|cost|premium|how much|afford|looking for|need|vergelyk|goedkoopste|qhathanisa)\b/i;

export function isConceptualOnly(text: string): boolean {
  // A referenced label such as “Annual premium” isn't a request to reprice.
  const question = text.replace(/^Regarding [^\n]+ \([^\n]+\)\n/, "");
  return (
    CONCEPTUAL_QUESTION.test(question) &&
    !STRONG_PRICING.test(question) &&
    !/\b(?:our|my) (?:combined |household )?(?:monthly |annual )?total\b/i.test(question)
  );
}

/**
 * The guard the route runs on every turn. A decline is not a pricing request:
 * it never repeats the card and never forces a tool. `evidenceTexts` is the
 * conversation's user texts in order; the latest text decides what is being
 * asked, the whole conversation decides what is already known.
 */
export function missingRequiredDetails(text: string, evidenceTexts?: readonly string[]): FieldId[] {
  // An unsupported product is refused by the route, never intake-gated into
  // a neighbouring product's form.
  if (quoteChecks(text).length || isUnsupportedProductAsk(text)) return [];
  // An unregistered kind with no supported product beside it is refused by
  // the route, never intake-gated into a neighbouring product's form.
  if (isUnregisteredKindAsk(text) && productsForText(text).length === 0) return [];
  // A submitted details message may omit the product. When the card's
  // answers skipped a field the schemas require (a loan term, a sum insured),
  // the ask it answers is in the earlier evidence: re-ask just that field
  // instead of leaving the model to price without it. The skippable child
  // ages stay exempt in missingFields, so this cannot loop on them.
  const submitted = text.trimStart().startsWith("Details from the intake card:");
  let selected = toolsForText(text);
  if (submitted && selected.length === 0 && evidenceTexts?.length) {
    selected = toolsForText(evidenceTexts.join("\n"));
  }
  if (selected.length === 0) return [];
  if (declinedDetails(text)) return [];
  if (!submitted && isConceptualOnly(text)) return [];
  const picker = broadComparison(text);
  if (picker === "medicalPlanType")
    return [picker, ...missingFields(selected, text, evidenceTexts)];
  if (picker) return [picker];
  if (!submitted && !isPricingRequest(text)) return [];
  return missingFields(selected, text, evidenceTexts);
}

/**
 * Whether a decline can still be priced: every required value is already
 * stated somewhere in the conversation and the only missing field is the
 * skippable child-ages step. Declining that step means "leave the ages
 * out", which the engine defines (every child at the child rate); declining
 * anything the schemas require is still respected.
 */
export function canPriceDespiteDecline(evidenceTexts: readonly string[]): boolean {
  const joined = evidenceTexts.join("\n");
  const selected = toolsForText(joined);
  if (selected.length === 0) return false;
  const latest = evidenceTexts[evidenceTexts.length - 1] ?? joined;
  return missingFields(selected, latest, evidenceTexts).every((field) => field === "childAges");
}
