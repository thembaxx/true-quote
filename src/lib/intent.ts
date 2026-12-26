/**
 * Deterministic intent parsing: the person's words -> one validated tool
 * call, with no model in the path (plan 037 Stream B).
 *
 * Fail-closed by design. The parser returns a call only when every value
 * the tool needs is read from an unambiguous place:
 * - submitted intake-card detail lines ("- principalZar: R150 000"), which
 *   already carry tool-input names;
 * - household counts/ages from the existing stated-details extraction;
 * - a Rand amount anchored to its role ("loan of R…", "insured for R…",
 *   "over 36 months"), or the text's single Rand amount when the product
 *   is unambiguous;
 * - named providers and tiers the person actually wrote.
 * Anything else (two unroled amounts, a payoff without both figures, a
 * counterfactual, a multi-tool ask) returns null and the route uses the
 * model exactly as before. The earlier routing experiment rejected
 * forcing tool choice without arguments; this parser supplies arguments
 * and lets the tool schemas have the final word.
 */
import type { DeskCategory } from "@/lib/categories";
import {
  cannotBePricedWithTools,
  declinedDetails,
  mergeStatedDetails,
  type ToolName,
} from "@/lib/intake";
import { isUnregisteredKindAsk, PRODUCTS, productsForText } from "@/lib/products";
import { providersInText } from "@/lib/providers";
import { isConceptualOnly, missingRequiredDetails, toolsForText } from "@/lib/requirements";
import { tools } from "@/lib/tools";

export type FastToolName = keyof typeof tools;

export interface DeterministicIntent {
  tool: FastToolName;
  args: Record<string, unknown>;
  category: DeskCategory | null;
}

const COUNTERFACTUAL = /\bwhat if\b|\bhypothetical(?:ly)?\b|\bsuppose\b|\bif i (?:were|had|was)\b/i;

/**
 * A Rand amount token: "R35 000", "R35,000", "R35000", "R1.2 million". The
 * R must not follow a letter: "over 20 years" contains an r before a
 * number that is a term, never an amount.
 */
const RAND_TOKEN =
  /(?<![A-Za-z])R\s?(\d{1,3}(?:[\s,]\d{3})+|\d{4,7}|\d+(?:\.\d+)?)\s*(million|miljoen)?/gi;

function parseAmountDigits(raw: string, multiplier?: string): number | null {
  const cleaned = raw.replace(/[\s,]/g, "");
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value <= 0) return null;
  return multiplier ? Math.round(value * 1_000_000) : Math.round(value);
}

/** Every Rand-prefixed amount in the text, in order. Bare numbers never count. */
export function randAmountsIn(text: string): number[] {
  const found: number[] = [];
  for (const match of text.matchAll(RAND_TOKEN)) {
    const value = parseAmountDigits(match[1], match[2]);
    if (value !== null) found.push(value);
  }
  return found;
}

/** The amount after an anchoring phrase, or undefined when the phrase is absent. */
function anchoredAmount(text: string, patterns: readonly RegExp[]): number | undefined {
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match) {
      const value = parseAmountDigits(match[1], match[2]);
      if (value !== null) return value;
    }
  }
  return undefined;
}

/** Term in months from "36 months" / "20 years" phrasing, or undefined. */
export function termMonthsIn(text: string): number | undefined {
  const months = /\b(\d{1,3})\s*(?:-\s*)?(?:months?|maande)\b/i.exec(text);
  if (months) return Number(months[1]);
  const years = /\b(\d{1,2})\s*(?:-\s*)?(?:years?|jaar)\b/i.exec(text);
  if (years) return Number(years[1]) * 12;
  return undefined;
}

const SUBMITTED_INT_KEYS = new Set([
  "ageYears",
  "children",
  "adults",
  "creditableCoverYears",
  "termMonths",
  // The annual care mix. A full-year rerun must carry the stated event counts
  // through routing, or a plain detail line would silently drop them and the
  // engine would fall back to its defaults.
  "gpVisitsPerYear",
  "specialistVisitsPerYear",
  "admissionsPerYear",
]);
const SUBMITTED_RAND_KEYS = new Set([
  "maxMonthlyBudgetZar",
  "chronicMonthlyZar",
  "sumInsuredZar",
  "principalZar",
  "balanceZar",
  "monthlyPaymentZar",
  "desiredLimitZar",
]);

/**
 * The intake card's submitted detail lines, parsed back into tool-input
 * values. Lines arrive as "- key: value" (see composeDetailsMessage); the
 * income line carries its budget ceiling after an arrow, and that target
 * is what is read. Latest occurrence wins, matching the card semantics.
 */
export function submittedDetailsFromTexts(
  texts: readonly string[],
): Record<string, number | number[]> {
  const out: Record<string, number | number[]> = {};
  for (const text of texts) {
    for (const line of text.split("\n")) {
      const match = /^\s*-\s*([A-Za-z]+)\s*:\s*(.+)$/.exec(line);
      if (!match) continue;
      const [, key, rest] = match;
      if (key === "childAges") {
        const ages = [...rest.matchAll(/\d{1,2}/g)].map((m) => Number(m[0]));
        if (ages.length > 0) out.childAges = ages;
        continue;
      }
      if (SUBMITTED_INT_KEYS.has(key)) {
        // Parse the complete value, not a truncated prefix: a fractional
        // count ("24.9") is not a valid whole number and must not silently
        // become 24 and then pass schema validation as a different count.
        // A trailing annotation is fine — ageYears carries "(date of birth …)"
        // — so the leading whole number is what the tool schema validates.
        // Valid whole counts, including zero, are kept.
        const raw = rest.trim();
        const match = /^([+-]?\d+(?:\.\d+)?)/.exec(raw);
        const value = match ? Number(match[1]) : Number.NaN;
        if (match && Number.isInteger(value)) out[key] = value;
        continue;
      }
      if (SUBMITTED_RAND_KEYS.has(key)) {
        // A submitted money field can be exactly zero or include cents. Read
        // its complete value before falling back to annotated prose.
        const exact = /^R\s*((?:\d{1,3}(?:[ ,\u00a0\u202f]\d{3})+|\d+)(?:\.\d{1,2})?)$/i.exec(
          rest.trim(),
        );
        const amount = exact ? Number(exact[1].replace(/[\s,]/g, "")) : randAmountsIn(rest)[0];
        if (amount !== undefined) out[key] = amount;
        continue;
      }
      if (key === "monthlyIncomeZar") {
        const arrow = rest.split("->")[1] ?? "";
        const [amount] = randAmountsIn(arrow);
        if (amount !== undefined) out.maxMonthlyBudgetZar = amount;
      }
    }
  }
  return out;
}

function categoryForTool(tool: string): DeskCategory | null {
  if (tool === "planMedicalYear" || tool === "simulateOutOfPocket") return "medical";
  return PRODUCTS.find((product) => product.tool === tool)?.category ?? null;
}

function providersFor(tool: string, evidence: string): string[] | undefined {
  const names = providersInText(evidence)
    .filter((rule) => rule.tools.includes(tool as never))
    .map((rule) => rule.name);
  return names.length > 0 ? names : undefined;
}

function tiersIn(text: string): string[] | undefined {
  const tiers: string[] = [];
  if (/hospital[- ]only/i.test(text)) tiers.push("hospital-only");
  if (/\bsaver\b/i.test(text)) tiers.push("saver");
  if (/\bcomprehensive\b/i.test(text)) tiers.push("comprehensive");
  return tiers.length > 0 ? tiers : undefined;
}

/**
 * Tiers from the most recent text that mentions any tier. An intake-card
 * continuation carries no tier words, so the restriction from the ask it
 * answers must survive; a later tier mention replaces it whole.
 */
function tiersInTexts(texts: readonly string[]): string[] | undefined {
  for (let index = texts.length - 1; index >= 0; index -= 1) {
    if (/^- comparison: Medical aid - Compare all plans$/m.test(texts[index])) return undefined;
    const tiers = tiersIn(texts[index]);
    if (tiers) return tiers;
  }
  return undefined;
}

/** The single Rand amount, only when the text carries exactly one. */
function soleAmount(text: string): number | undefined {
  const amounts = randAmountsIn(text);
  return amounts.length === 1 ? amounts[0] : undefined;
}

function validate(tool: FastToolName, args: Record<string, unknown>): DeterministicIntent | null {
  const schema = (
    tools[tool] as unknown as {
      inputSchema: {
        safeParse: (v: unknown) => { success: boolean; data?: Record<string, unknown> };
      };
    }
  ).inputSchema;
  const parsed = schema.safeParse(args);
  if (!parsed.success || !parsed.data) return null;
  return { tool, args: parsed.data, category: categoryForTool(tool) };
}

// Only replay an unambiguous, complete request followed by single-field
// corrections. Rebuild from user text, never client-supplied assistant output.
export function correctedIntent(texts: readonly string[]): DeterministicIntent | null {
  if (texts.length < 2) return null;
  const edits: Array<{ field: string; value: number }> = [];
  for (let index = texts.length - 1; index >= 0; index--) {
    const text = texts[index].trim().replace(/[.!?]$/, "");
    const visits =
      /^(?:what if i (?:need|have)|use|make that) (\d{1,2}) gp visits? (?:a|per) year$/i.exec(text);
    if (visits) {
      edits.push({ field: "gpVisitsPerYear", value: Number(visits[1]) });
      continue;
    }
    if (
      /^(?:(?:change (?:the )?term to|use|make (?:it|that)) )?\d{1,3} (?:months?|years?)(?: instead)?$/i.test(
        text,
      )
    ) {
      edits.push({ field: "termMonths", value: termMonthsIn(text) ?? 0 });
      continue;
    }
    const money =
      /^(change (?:the )?(?:insured value|sum insured|cover) to|make (?:it|that)|(?:i can )?pay) (R\s?(?:\d{1,3}(?:[ ,]\d{3})+|\d{1,7}))( a month| per month| monthly)?(?: instead)?$/i.exec(
        text,
      );
    if (money) {
      const payment = /pay$/i.test(money[1]);
      if (payment !== Boolean(money[3])) return null;
      edits.push({
        field: payment ? "monthlyPaymentZar" : "sumInsuredZar",
        value: soleAmount(money[2]) ?? 0,
      });
      continue;
    }
    if (
      !edits.length ||
      COUNTERFACTUAL.test(text) ||
      isConceptualOnly(text) ||
      cannotBePricedWithTools(text) ||
      isUnregisteredKindAsk(text) ||
      missingRequiredDetails(text).length
    )
      return null;
    const base = parseIntent([text]);
    if (!base) return null;
    if (
      base.tool === "searchMedicalPlans" &&
      edits.every((edit) => edit.field === "gpVisitsPerYear")
    ) {
      return validate("planMedicalYear", { ...base.args, gpVisitsPerYear: edits[0].value });
    }
    const field =
      base.tool === "calculateCreditOptions" || base.tool === "calculateHomeLoanOptions"
        ? "termMonths"
        : base.tool === "calculateCreditCardOptions"
          ? "monthlyPaymentZar"
          : base.tool === "searchInsuranceQuotes"
            ? "sumInsuredZar"
            : null;
    if (!field || edits.some((edit) => edit.field !== field || edit.value <= 0)) return null;
    if (
      field === "sumInsuredZar" &&
      (randAmountsIn(text).length !== 1 ||
        productsForText(text).filter((product) => product.insuranceProduct).length !== 1 ||
        (base.args.product !== "phone" && base.args.ageYears === undefined))
    )
      return null;
    return validate(base.tool, { ...base.args, [field]: edits[0].value });
  }
  return null;
}

/**
 * Parse the turn's texts into one deterministic tool call, or null when
 * the model must answer instead. Routing reuses toolsForText so the fast
 * path selects the same tool the gate already selected.
 */
export function parseIntent(texts: readonly string[]): DeterministicIntent | null {
  const latest = texts[texts.length - 1] ?? "";
  if (!latest || declinedDetails(latest) || COUNTERFACTUAL.test(latest)) return null;

  let selected = toolsForText(latest);
  // A submitted intake card (or a bare correction like "make that 3
  // adults") arrives with no product words in its own text; the ask it
  // continues is the most recent earlier text that routes somewhere.
  if (selected.length === 0) {
    for (let index = texts.length - 2; index >= 0; index -= 1) {
      const earlier = toolsForText(texts[index]);
      if (earlier.length > 0) {
        selected = earlier;
        break;
      }
    }
  }
  const annualPair =
    selected.length === 2 &&
    selected.includes("searchMedicalPlans") &&
    selected.includes("planMedicalYear");
  if (selected.length !== 1 && !annualPair) return null;
  const tool = (annualPair ? "planMedicalYear" : selected[0]) as FastToolName;

  const evidence = texts.join("\n");
  const submitted = submittedDetailsFromTexts(texts);
  const stated = mergeStatedDetails(texts);
  // Values stated in the latest text itself (prose or its own detail
  // lines) outrank older submitted values: "make that 3 adults" after a
  // card that said 2 is a correction, not a contradiction to ignore.
  const latestSubmitted = submittedDetailsFromTexts([latest]);
  const latestStated = mergeStatedDetails([latest]);
  const num = (key: string): number | undefined => {
    const value = submitted[key];
    return typeof value === "number" ? value : undefined;
  };

  if (tool === "searchMedicalPlans" || tool === "planMedicalYear") {
    const children =
      (typeof latestSubmitted.children === "number" ? latestSubmitted.children : undefined) ??
      latestStated.children ??
      num("children") ??
      stated.children;
    if (children === undefined) return null;
    const childAgesRaw =
      (Array.isArray(latestSubmitted.childAges) ? latestSubmitted.childAges : undefined) ??
      latestStated.childAges ??
      submitted.childAges ??
      stated.childAges;
    const args: Record<string, unknown> = { children };
    const adults =
      (typeof latestSubmitted.adults === "number" ? latestSubmitted.adults : undefined) ??
      latestStated.adults ??
      num("adults") ??
      stated.adults;
    if (adults !== undefined) args.adults = adults;
    // A partial age list must never be trusted: omit it whole (the schema
    // refinement would reject a mismatched list anyway).
    if (Array.isArray(childAgesRaw) && childAgesRaw.length === children) {
      args.childAges = childAgesRaw;
    }
    const ageYears = num("ageYears") ?? stated.ageYears;
    if (ageYears !== undefined) args.ageYears = ageYears;
    const creditable = num("creditableCoverYears") ?? stated.creditableCoverYears;
    if (creditable !== undefined) args.creditableCoverYears = creditable;
    const budget = num("maxMonthlyBudgetZar");
    if (budget !== undefined) args.maxMonthlyBudgetZar = budget;
    if (tool === "planMedicalYear") {
      const chronic = num("chronicMonthlyZar");
      if (chronic !== undefined) args.chronicMonthlyZar = chronic;
      // The event mix a rerun stated. Latest submitted wins; an explicit zero
      // is kept (it is a stated expectation, not a missing input).
      const gpVisits = num("gpVisitsPerYear");
      if (gpVisits !== undefined) args.gpVisitsPerYear = gpVisits;
      const specialistVisits = num("specialistVisitsPerYear");
      if (specialistVisits !== undefined) args.specialistVisitsPerYear = specialistVisits;
      const admissions = num("admissionsPerYear");
      if (admissions !== undefined) args.admissionsPerYear = admissions;
    }
    const providers = providersFor(tool, evidence);
    if (providers) args.providers = providers;
    const tiers = tiersInTexts(texts);
    if (tiers) args.tiers = tiers;
    return validate(tool, args);
  }

  if (tool === "searchInsuranceQuotes") {
    // A picked type from the intake card arrives as a `- product: car` line,
    // which product keywords in prose do not match; read it back before
    // falling back to the words in the latest text.
    const submittedProduct = [...texts]
      .reverse()
      .map((text) => /^\s*-\s*product\s*:\s*([a-z]+)\s*$/im.exec(text)?.[1])
      .find((id) => id !== undefined);
    const product =
      submittedProduct ??
      productsForText(latest).find((def) => def.insuranceProduct)?.insuranceProduct;
    if (!product) return null;
    // Latest prose anchors outrank an older card value (a correction);
    // detail lines in the latest text parse to the submitted value itself.
    const sumInsured =
      anchoredAmount(latest, [
        /(?:sum insured|insured for|cover(?:ed)? (?:of|for)|value of|worth)\s*(?:for\s*)?(?<![A-Za-z])R\s?([\d][\d\s,]*)(?:\s*(million|miljoen))?/i,
        /(?<![A-Za-z])R\s?([\d][\d\s,]*)(?:\s*(million|miljoen))?[^.]{0,30}\b(?:sum insured|insured|cover)\b/i,
      ]) ??
      soleAmount(latest) ??
      num("sumInsuredZar");
    if (sumInsured === undefined) return null;
    const args: Record<string, unknown> = { product, sumInsuredZar: sumInsured };
    const ageYears = num("ageYears") ?? stated.ageYears;
    if (ageYears !== undefined) args.ageYears = ageYears;
    const budget = num("maxMonthlyBudgetZar");
    if (budget !== undefined) args.maxMonthlyBudgetZar = budget;
    const providers = providersFor(tool, evidence);
    if (providers) args.providers = providers;
    return validate(tool, args);
  }

  if (tool === "calculateCreditOptions" || tool === "calculateHomeLoanOptions") {
    const principal =
      anchoredAmount(latest, [
        /(?:borrow|loan of|loan for|bond of|mortgage of|financ\w+)\s*(?:a\s*)?(?:(?<![A-Za-z])R\s?)?([\d][\d\s,]*)(?:\s*(million|miljoen))?/i,
        /(?<![A-Za-z])R\s?([\d][\d\s,]*)(?:\s*(million|miljoen))?[^.]{0,25}\b(?:loan|bond|mortgage)\b/i,
      ]) ??
      soleAmount(latest) ??
      num("principalZar");
    const termMonths = termMonthsIn(latest) ?? num("termMonths");
    if (principal === undefined || termMonths === undefined) return null;
    const args: Record<string, unknown> = { principalZar: principal, termMonths };
    const budget = num("maxMonthlyBudgetZar");
    if (budget !== undefined) args.monthlyBudgetZar = budget;
    const providers = providersFor(tool, evidence);
    if (providers) args.providers = providers;
    return validate(tool, args);
  }

  if (tool === "searchCreditCards") {
    const desired =
      anchoredAmount(latest, [
        /(?:credit limit|limit) of\s*(?<![A-Za-z])R\s?([\d][\d\s,]*)(?:\s*(million|miljoen))?/i,
        /(?:want|need|looking for)[^.]{0,30}(?<![A-Za-z])R\s?([\d][\d\s,]*)(?:\s*(million|miljoen))?[^.]{0,20}\blimit\b/i,
      ]) ??
      soleAmount(latest) ??
      num("desiredLimitZar");
    if (desired === undefined) return null;
    const args: Record<string, unknown> = { desiredLimitZar: desired };
    const providers = providersFor(tool, evidence);
    if (providers) args.providers = providers;
    return validate(tool, args);
  }

  if (tool === "calculateCreditCardOptions") {
    const balance =
      anchoredAmount(latest, [
        /(?:balance|owe|owes|owed|outstanding)[^.]{0,30}?(?<![A-Za-z])R\s?([\d][\d\s,]*)(?:\s*(million|miljoen))?/i,
        /(?<![A-Za-z])R\s?([\d][\d\s,]*)(?:\s*(million|miljoen))?[^.]{0,25}\b(?:balance|owed|outstanding)\b/i,
      ]) ?? num("balanceZar");
    const payment =
      anchoredAmount(latest, [
        /(?:pay|paying|payment of|pay)\b[^.]{0,30}?(?<![A-Za-z])R\s?([\d][\d\s,]*)(?:\s*(million|miljoen))?/i,
        /(?<![A-Za-z])R\s?([\d][\d\s,]*)(?:\s*(million|miljoen))?[^.]{0,25}\b(?:a month|per month|monthly)\b/i,
      ]) ?? num("monthlyPaymentZar");
    if (balance === undefined || payment === undefined || balance === payment) return null;
    const args: Record<string, unknown> = { balanceZar: balance, monthlyPaymentZar: payment };
    const budget = num("maxMonthlyBudgetZar");
    if (budget !== undefined) args.monthlyBudgetZar = budget;
    const providers = providersFor(tool, evidence);
    if (providers) args.providers = providers;
    return validate(tool, args);
  }

  // planHousehold and simulateOutOfPocket stay with the model for now:
  // household nesting and plan chaining are exactly where role errors hide.
  return null;
}

export type { ToolName };
