import { quoteKinds, quoteProducts } from "./quote-products";
/**
 * The product registry: every priced thing the desk can quote, by category.
 *
 * A product is a priced subcategory inside one of the three lock categories
 * (medical / insurance / credit). Routing, intake gating and the system
 * prompt read this list instead of re-typing keywords per module, and an
 * ask that names no product here is refused rather than mapped to the
 * closest engine. Adding a product is: a registry entry, a dataset, an
 * engine (or an engine arm), and check fixtures — the cards, compare table,
 * lock loop and saved shelf already handle any product in these categories.
 */

export type DeskCategoryId = "medical" | "insurance" | "credit";

export const INSURANCE_PRODUCTS = ["car", "building", "contents", "life", "phone"] as const;
export type InsuranceProductId = (typeof INSURANCE_PRODUCTS)[number];

export type ProductToolName =
  | "searchMedicalPlans"
  | "planMedicalYear"
  | "searchInsuranceQuotes"
  | "calculateCreditOptions"
  | "calculateCreditCardOptions"
  | "searchCreditCards"
  | "calculateHomeLoanOptions"
  | "planHousehold";

export interface ProductDef {
  id: string;
  category: DeskCategoryId;
  label: string;
  tool: ProductToolName;
  /** Insurance product id when the product prices through the insurance engine. */
  insuranceProduct?: InsuranceProductId;
  /** Lowercase phrases that point at this product, most specific first in the list order. */
  keywords: readonly string[];
}

/**
 * Order matters: specific products are matched before generic ones, so
 * "home loan" and "credit card" win over the bare word "loan"/"credit",
 * and "phone insurance" wins over "insurance".
 */
export const PRODUCTS: readonly ProductDef[] = [
  {
    id: "home-loan",
    category: "credit",
    label: "Home loan",
    tool: "calculateHomeLoanOptions",
    keywords: ["home loan", "bond", "mortgage", "home finance"],
  },
  {
    id: "credit-card",
    category: "credit",
    label: "Credit card",
    // Wanting a card at a limit is the default ask; settling a balance the
    // person already owes is routed to the payoff tool by intent in
    // requirements.ts, never priced with this search.
    tool: "searchCreditCards",
    keywords: ["credit card", "credit limit"],
  },
  {
    id: "phone-insurance",
    category: "insurance",
    label: "Phone insurance",
    tool: "searchInsuranceQuotes",
    insuranceProduct: "phone",
    keywords: [
      "phone insurance",
      "phone cover",
      "gadget insurance",
      "gadget cover",
      "cellphone insurance",
    ],
  },
  {
    id: "medical-aid",
    category: "medical",
    label: "Medical aid",
    tool: "searchMedicalPlans",
    keywords: [
      "medical aid",
      "medical scheme",
      "hospital plan",
      "hospital cover",
      "health cover",
      "medical",
      "mediese fonds",
      "mediese hulp",
      "mediese skema",
      "gesondheidsversekering",
      "ezokwelapha",
      "lwezokwelapha",
      "umshwalense wezempilo",
      "siekefonds",
    ],
  },
  {
    id: "car-insurance",
    category: "insurance",
    label: "Car insurance",
    tool: "searchInsuranceQuotes",
    insuranceProduct: "car",
    keywords: [
      "car insurance",
      "car cover",
      "vehicle insurance",
      "vehicle cover",
      "motorversekering",
    ],
  },
  {
    id: "building-insurance",
    category: "insurance",
    label: "Home building insurance",
    tool: "searchInsuranceQuotes",
    insuranceProduct: "building",
    keywords: ["building insurance", "home cover", "building cover", "home insurance"],
  },
  {
    id: "contents-insurance",
    category: "insurance",
    label: "Home contents insurance",
    tool: "searchInsuranceQuotes",
    insuranceProduct: "contents",
    keywords: ["contents insurance", "contents cover", "household contents", "house contents"],
  },
  {
    id: "life-insurance",
    category: "insurance",
    label: "Life insurance",
    tool: "searchInsuranceQuotes",
    insuranceProduct: "life",
    keywords: ["life insurance", "life cover", "term life", "lewensversekering"],
  },
  {
    id: "personal-loan",
    category: "credit",
    label: "Personal loan",
    tool: "calculateCreditOptions",
    keywords: ["personal loan", "loan", "borrow", "credit", "finance", "persoonlike lening"],
  },
  {
    id: "generic-insurance",
    category: "insurance",
    label: "Insurance",
    tool: "searchInsuranceQuotes",
    keywords: ["insurance", "cover"],
  },
];

/** Priced asks the datasets cannot answer yet. Refused, never mapped to a neighbour. */
export const UNSUPPORTED_PRODUCT_PATTERNS: readonly RegExp[] = [
  /\bpet insurance\b/i,
  /\btravel insurance\b/i,
  /\bincome protection\b/i,
  /\bdisability cover\b/i,
];

export function isUnsupportedProductAsk(text: string): boolean {
  return UNSUPPORTED_PRODUCT_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Kinds of insurance and credit that naming a neighbouring registered
 * product would silently misprice. Detection is structural, from the
 * person's own nouns: an insurance ask whose modifier or covered object is
 * not a registered kind ("boat insurance", "insurance for my business"),
 * or a credit ask naming a facility the credit engines do not price (an
 * overdraft, rent-to-own, a student loan). Generic adjectives and bare
 * "insurance" or "loan" asks are not kinds and never match. These helpers
 * only name the gap; the route refuses it with one UnavailableCard.
 */
const REGISTERED_INSURANCE_MODIFIERS = new Set([
  "medical",
  "mediese",
  "hospital",
  "health",
  "car",
  "vehicle",
  "auto",
  "motor",
  "building",
  "home",
  "contents",
  "household",
  "life",
  "term",
  "phone",
  "cellphone",
  "gadget",
  "short-term",
  "short",
  "comprehensive",
  "full",
  "complete",
  "affordable",
  "cheap",
  "cheapest",
  "best",
  "good",
  "new",
  "no",
  "any",
  "annual",
  "fully",
]);

const REGISTERED_INSURANCE_OBJECTS = new Set([
  "car",
  "vehicle",
  "auto",
  "phone",
  "cellphone",
  "gadget",
  "home",
  "house",
  "building",
  "contents",
  "household",
  "family",
  "wife",
  "husband",
  "partner",
  "spouse",
  "children",
  "child",
  "kids",
  "kid",
  "me",
  "myself",
  "us",
  "him",
  "her",
  "them",
  "everyone",
  "everybody",
  "life",
  "medical",
  "hospital",
  "health",
]);

export function hasUnregisteredInsuranceKind(text: string): boolean {
  const lower = text.toLowerCase();
  if (/\bcredit life insurance\b/.test(lower)) return true;
  for (const match of lower.matchAll(/([a-z][a-z-]*)\s+(?:insurance|cover|insured)\b/g)) {
    if (!REGISTERED_INSURANCE_MODIFIERS.has(match[1])) return true;
  }
  for (const match of lower.matchAll(
    /(?:insurance|cover|insure|insuring)\s+for\s+(?:my|our|a|an|the)?\s*([a-z][a-z-]*)/g,
  )) {
    // "Car insurance for my Toyota Corolla": a registered kind already names
    // the product, so the possessive phrase identifies the insured asset
    // (often a make or model) rather than introducing another kind.
    const modifier = lower.slice(0, match.index).match(/([a-z][a-z-]*)\s+$/)?.[1];
    if (modifier && REGISTERED_INSURANCE_MODIFIERS.has(modifier)) continue;
    if (!REGISTERED_INSURANCE_OBJECTS.has(match[1])) return true;
  }
  for (const match of lower.matchAll(
    /(?:insure|insuring)\s+(?:my|our|a|an|the)?\s*([a-z][a-z-]*)/g,
  )) {
    if (!REGISTERED_INSURANCE_OBJECTS.has(match[1])) return true;
  }
  return false;
}

const UNREGISTERED_CREDIT_PATTERNS: readonly RegExp[] = [
  /\boverdraft\b/i,
  /\brent[- ]to[- ]own\b/i,
  /\bhire purchase\b/i,
  /\bbuy now pay later\b/i,
  /\bbnpl\b/i,
  /\bpayday (?:loan|advance)\b/i,
  /\bmicro ?loan\b/i,
  /\bmicro[- ]?lending\b/i,
  /\bbridging (?:loan|finance|financing)\b/i,
  /\bpension[- ]backed\b/i,
  /\basset finance\b/i,
  /\bhome equity\b/i,
  /\bheloc\b/i,
  /\bline of credit\b/i,
  /\bcredit line\b/i,
  /\bsalary advance\b/i,
  /\brevolving (?:facility|loan)\b/i,
  /\bcar lease\b/i,
  /\bvehicle leasing\b/i,
  /\bleasing\b/i,
];

const SPECIFIC_LOAN_PHRASE = /\b(?:personal loans?|persoonlike lening)\b/i;
const REGISTERED_CREDIT_MODIFIERS = new Set([
  "personal",
  "car",
  "vehicle",
  "auto",
  "home",
  "consolidation",
  "unsecured",
  "cheapest",
  "best",
  "new",
  "affordable",
  "a",
  "an",
  "the",
  "my",
  "no",
]);
const REGISTERED_CREDIT_OBJECTS = new Set([
  "car",
  "vehicle",
  "auto",
  "home",
  "house",
  "personal",
  "consolidation",
  "debt",
  "family",
]);

// Match only a standalone category request. A purpose, amount, provider,
// specific product or explanatory question must follow the normal route.
export function broadComparison(text: string) {
  const ask = text
    .split("\n\nProfile: ")[0]
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, "")
    .replace(/\s+/g, " ")
    .replace(/^(?:can you )?help me (?:with |compare )/, "")
    .replace(/^(?:i (?:want|need) |can i get )?a quote for /, "");
  const match =
    /^(?:please )?(?:(?:i(?:'m| am)? )?(?:want|need|looking for|compare|show me|find me|get me|can i get|can you compare|quotes? for) )?(?:a |some )?(?:best |affordable |cheap |cheapest )?(credit|loans?|medical aid|medical schemes?)(?: options?| products?| quotes?| plans?)?(?: please)?$/.exec(
      ask,
    );
  if (!match) return null;
  if (match[1] === "credit") return "creditProduct";
  if (match[1].startsWith("loan")) return "loanProduct";
  return "medicalPlanType";
}

export function hasUnregisteredCreditKind(text: string): boolean {
  if (broadComparison(text) === "loanProduct") return false;
  if (UNREGISTERED_CREDIT_PATTERNS.some((pattern) => pattern.test(text))) return true;
  // A registered loan phrase prices by amount and term whatever the money
  // is for; only structural asks with no such phrase can be another kind.
  if (SPECIFIC_LOAN_PHRASE.test(text)) return false;
  const lower = text.toLowerCase();
  for (const match of lower.matchAll(/([a-z][a-z-]*)\s+(?:loans?|finance|financing)\b/g)) {
    if (!REGISTERED_CREDIT_MODIFIERS.has(match[1])) return true;
  }
  for (const match of lower.matchAll(
    /(?:loan|finance|financing|credit)\s+for\s+(?:a|an|my|the|our)?\s*([a-z][a-z-]*)/g,
  )) {
    if (!REGISTERED_CREDIT_OBJECTS.has(match[1])) return true;
  }
  return false;
}

/** A pricing intent: a figure is wanted, not an explanation. */
const PRICING_INTENT =
  /\b(?:quote|quotes|price|pricing|cost|premium|compare|cheapest|how much|afford|looking for|need|want|get|buy|apply|please)\b|R\s?\d|\d{4,}/i;

/**
 * A pricing ask for a kind with no registry product and no dataset. Used to
 * refuse deterministically instead of letting generic words ("insurance",
 * "finance") route the ask to a neighbouring engine. Conceptual questions
 * about such a kind are not pricing asks and stay prose.
 */
export function isUnregisteredKindAsk(text: string): boolean {
  if (!PRICING_INTENT.test(text)) return false;
  return hasUnregisteredInsuranceKind(text) || hasUnregisteredCreditKind(text);
}

function hasBoundaries(lower: string, index: number, keyword: string): boolean {
  const before = index === 0 ? " " : lower[index - 1];
  const afterIndex = index + keyword.length;
  const after = afterIndex >= lower.length ? " " : lower[afterIndex];
  const boundary = (char: string) => !/[a-z0-9]/.test(char);
  // A trailing plural s still counts as the same word: "credit cards".
  const pluralBoundary =
    after === "s" && (afterIndex + 1 >= lower.length || boundary(lower[afterIndex + 1]));
  return boundary(before) && (boundary(after) || pluralBoundary);
}

const NEGATION = /\b(not|no|never|without|don't|dont|do not)\b/;

/**
 * Whether the words just before a keyword negate it ("not a home loan,
 * just a personal loan"). Only the last four words of the current clause
 * count, so an earlier "no children" never negates a later product.
 */
function isNegated(lower: string, index: number): boolean {
  const clauseStart = Math.max(
    lower.lastIndexOf(".", index - 1),
    lower.lastIndexOf(",", index - 1),
    lower.lastIndexOf(";", index - 1),
    index - 48,
  );
  const tail = lower
    .slice(clauseStart + 1, index)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(-4)
    .join(" ");
  return NEGATION.test(tail);
}

const CLAUSE_SEPARATORS = [".", "\n", ";", ",", " and "];

/** The clause around an index, split on sentence and conjunction boundaries. */
function clauseBounds(lower: string, index: number): { start: number; end: number } {
  let start = 0;
  for (const sep of CLAUSE_SEPARATORS) {
    const at = lower.lastIndexOf(sep, index - 1);
    if (at >= 0) start = Math.max(start, at + sep.length);
  }
  let end = lower.length;
  for (const sep of CLAUSE_SEPARATORS) {
    const at = lower.indexOf(sep, index);
    if (at >= 0) end = Math.min(end, at);
  }
  return { start, end };
}

/**
 * Whether a mention is history, not the ask: "medical scheme cover since
 * 2015" inside a life-cover request. A recent "have/has/had" before the
 * keyword with no asking verb ("compare", "want") after it counts as
 * context the person already has, not a product being quoted now.
 */
function isHistoryContext(lower: string, index: number): boolean {
  const sentenceStart =
    Math.max(
      lower.lastIndexOf(".", index - 1),
      lower.lastIndexOf("\n", index - 1),
      lower.lastIndexOf(";", index - 1),
    ) + 1;
  const tail = lower.slice(Math.max(sentenceStart, index - 80), index);
  const lastOf = (words: readonly string[]): number =>
    Math.max(-1, ...words.map((word) => tail.lastIndexOf(word)));
  const historyAt = lastOf(["have", "has", "had", "having", "existing", "currently"]);
  if (historyAt < 0) return false;
  const askAt = lastOf(["compare", "want", "need", "looking", "get", "buy", "switch", "cheapest"]);
  return historyAt > askAt;
}

/** A negated charge ("no deposit car loan") still names a wanted product. */
export function quoteChecks(text: string) {
  const lower = text
    .toLowerCase()
    .split("\n\nprofile: ")[0]
    .replace(/\b(?:no|without)(?: a)?[ -](?:deposit|balloon|down payment|upfront fees?)\b/g, "");
  return quoteKinds.filter((kind) => {
    const pattern = new RegExp(quoteProducts[kind].match.source, "gi");
    for (const hit of lower.matchAll(pattern)) if (!isNegated(lower, hit.index)) return true;
    return false;
  });
}

/**
 * The products a message points at, most specific first. A generic keyword
 * ("insurance", "loan") only counts when no specific product matched the
 * same span, so "phone insurance" never also yields "car insurance".
 * Negated mentions ("not a bond — a personal loan") do not count.
 */
export function productsForText(text: string): ProductDef[] {
  const local = quoteChecks(text);
  const lower = text.toLowerCase();
  const matched: { def: ProductDef; index: number; length: number }[] = [];
  for (const def of PRODUCTS) {
    for (const keyword of def.keywords) {
      let from = 0;
      let affirmed = -1;
      for (;;) {
        const at = lower.indexOf(keyword, from);
        if (at === -1) break;
        if (hasBoundaries(lower, at, keyword) && !isNegated(lower, at)) {
          affirmed = at;
          break;
        }
        from = at + keyword.length;
      }
      if (affirmed !== -1) {
        matched.push({ def, index: affirmed, length: keyword.length });
        break;
      }
    }
  }
  // Proximity phrasing the keyword list cannot spell: "insurance for my
  // phone" in either word order, within one clause.
  const phoneDef = PRODUCTS.find((def) => def.id === "phone-insurance");
  if (phoneDef && !matched.some((hit) => hit.def === phoneDef)) {
    for (const pattern of [
      /\b(phone|cellphone|gadget)\b[^.;]{0,40}\b(insurance|cover|insured|insure)\b/,
      /\b(insurance|cover|insure)\b[^.;]{0,40}\b(phone|cellphone|gadget)\b/,
    ]) {
      const found = pattern.exec(lower);
      if (found && !isNegated(lower, found.index)) {
        matched.push({ def: phoneDef, index: found.index, length: found[0].length });
        break;
      }
    }
  }
  // History mentions route nothing, and a generic "cover"/"insurance" in a
  // clause a specific product already matched ("medical scheme cover for
  // 12 years") must not pull in the generic insurance engine beside it.
  for (let index = matched.length - 1; index >= 0; index -= 1) {
    const hit = matched[index];
    if (isHistoryContext(lower, hit.index)) {
      matched.splice(index, 1);
      continue;
    }
    if (hit.def.id === "generic-insurance") {
      // A specific keyword anywhere in the same clause suppresses the
      // generic one, even when that product's recorded match sits in an
      // earlier clause ("medical aid for 2 adults, medical scheme cover…").
      const bounds = clauseBounds(lower, hit.index);
      const clause = lower.slice(bounds.start, bounds.end);
      const specificInClause = PRODUCTS.filter((def) => def.id !== "generic-insurance").some(
        (def) => def.keywords.some((keyword) => clause.includes(keyword)),
      );
      if (specificInClause) matched.splice(index, 1);
    }
  }
  // An unregistered kind routes nothing: its generic word ("insurance" in
  // "boat insurance", "finance" in "rent-to-own finance") must not pull in
  // the neighbouring engine. Specific products elsewhere in the ask stay,
  // so a mixed ask still prices its supported parts.
  const unregisteredInsurance = hasUnregisteredInsuranceKind(text);
  const unregisteredCredit = hasUnregisteredCreditKind(text);
  const specificLoanPresent = SPECIFIC_LOAN_PHRASE.test(text);
  for (let index = matched.length - 1; index >= 0; index -= 1) {
    const hit = matched[index];
    if (
      local.length &&
      (hit.def.id === "generic-insurance" ||
        (hit.def.id === "personal-loan" && !specificLoanPresent))
    ) {
      matched.splice(index, 1);
      continue;
    }
    if (hit.def.id === "generic-insurance" && unregisteredInsurance) matched.splice(index, 1);
    if (hit.def.id === "personal-loan" && unregisteredCredit && !specificLoanPresent) {
      matched.splice(index, 1);
    }
  }
  matched.sort((a, b) => a.index - b.index || b.length - a.length);
  const kept: ProductDef[] = [];
  const claimed: { start: number; end: number }[] = [];
  for (const hit of matched) {
    const start = hit.index;
    const end = hit.index + hit.length;
    const overlaps = claimed.some((span) => start < span.end && end > span.start);
    if (overlaps) continue;
    claimed.push({ start, end });
    if (!kept.includes(hit.def)) kept.push(hit.def);
  }
  return kept;
}

export function productById(id: string): ProductDef | null {
  return PRODUCTS.find((def) => def.id === id) ?? null;
}

/** Standalone insurance comparisons stay local. Keep broad household and mixed
 * requests on the regular tool path, which explicitly lists unpriced items. */
export function deskChecks(text: string) {
  const direct = quoteChecks(text);
  if (
    direct.length ||
    /\b(?:household budget|whole household|combined total|planhousehold)\b/i.test(text)
  )
    return direct;
  const products = productsForText(text);
  if (products.length === 1 && products[0].insuranceProduct) return ["insurance-quote" as const];
  return direct;
}
