import {
  householdSchema,
  medicalSearchSchema,
  insuranceSearchSchema,
  creditSearchSchema,
} from "@/lib/inputs";
import {
  cannotBePricedWithTools,
  declinedDetails,
  mergeStatedDetails,
  suggestedMonthlyBudgetZar,
  type ToolName,
} from "@/lib/intake";
import { isUnregisteredKindAsk, productsForText } from "@/lib/products";
import { randAmountsIn, termMonthsIn } from "@/lib/intent";
import { isConceptualOnly, missingRequiredDetails, toolsForText } from "@/lib/requirements";
import { providersInText } from "@/lib/providers";
import type { DeterministicCall } from "@/lib/deterministic-model";

type Selection = {
  members?: { adults: number; children: number; childAges?: number[] };
  insurance?: { product: string; sumInsuredZar: number; ageYears?: number };
  loan?: { principalZar: number; termMonths: number };
  budget?: number;
  suggestedBudget?: true;
  gpVisits?: number;
};

type Plan = { calls: DeterministicCall[]; scope: ToolName[] };

// A total and a set of separate comparisons have different meanings. Keep the
// component tools in scope even for a single household call so all category
// pause and freshness checks still apply.
function compile(state: Selection): Plan | null {
  const calls: DeterministicCall[] = [];
  if (state.members) {
    const parsed = medicalSearchSchema.safeParse(state.members);
    if (!parsed.success) return null;
    calls.push({ tool: "searchMedicalPlans", args: parsed.data });
  }
  if (state.insurance) {
    const parsed = insuranceSearchSchema.safeParse(state.insurance);
    if (!parsed.success) return null;
    calls.push({ tool: "searchInsuranceQuotes", args: parsed.data });
  }
  if (state.loan) {
    const parsed = creditSearchSchema.safeParse(state.loan);
    if (!parsed.success) return null;
    calls.push({ tool: "calculateCreditOptions", args: parsed.data });
  }
  const scope = calls.map((call) => call.tool);
  if (state.budget === undefined) return calls.length ? { calls, scope } : null;
  if (!state.members) return null;
  const parsed = householdSchema.safeParse({
    ...state.members,
    monthlyBudgetZar: state.budget,
    ...(state.suggestedBudget && { suggestedBudget: true }),
    ...(state.gpVisits !== undefined && { gpVisitsPerYear: state.gpVisits }),
    ...(state.insurance && { insurance: state.insurance }),
    ...(state.loan && { loan: state.loan }),
  });
  return parsed.success ? { calls: [{ tool: "planHousehold", args: parsed.data }], scope } : null;
}

const amountPattern = /\bR\s?(?:\d{1,3}(?:[ ,]\d{3})+|\d{1,7})(?:\s+million)?\b/gi;

// Bind money to its own clause. Reject extra values, unsupported products,
// filters or questions rather than guessing how to split them.
function initial(text: string): Selection | null {
  const tools = toolsForText(text);
  const combined = tools.includes("planHousehold");
  if (!combined && tools.length < 2) return null;
  if (isConceptualOnly(text) || missingRequiredDetails(text).length) return null;
  if (
    cannotBePricedWithTools(text) ||
    declinedDetails(text) ||
    isUnregisteredKindAsk(text) ||
    providersInText(text).length ||
    /\b(?:no(?! children)|not|without|except|instead|exclude|remove|only|or|plus interest|excess|comprehensive|saver|tier|annual|yearly|chronic|visits?|admissions?|deposit|balloon|what if|prior cover|late joiner|hospital|years of cover|per week|weekly|either|versus|vs|between|roughly|approximately)\b/i.test(
      text,
    )
  )
    return null;
  if (
    tools.some(
      (tool) =>
        ![
          "searchMedicalPlans",
          "searchInsuranceQuotes",
          "calculateCreditOptions",
          "planHousehold",
        ].includes(tool),
    )
  )
    return null;

  const state: Selection = {};
  const amounts = randAmountsIn(text);
  let i = 0;
  const normalized = text.replace(amountPattern, () => "#" + i++).toLowerCase();
  if (i !== amounts.length || /[#%]|\d\.\d/.test(text)) return null;
  const used = new Set<number>();
  function value(index: string) {
    const key = Number(index);
    used.add(key);
    return amounts[key];
  }
  const budget = normalized.match(
    /\b(?:monthly budget|budget per month|budget)(?: is| of|:)?\s*#(\d+)(?: a month| per month)?\s*[.?!]?$/,
  );
  const income = normalized.match(
    /\b(?:i earn|monthly income(?: is)?) #(\d+)(?: a month| per month)?[.?!]?$/,
  );
  if (combined) {
    if (budget) state.budget = value(budget[1]);
    else if (income) {
      state.budget = suggestedMonthlyBudgetZar(value(income[1]));
      state.suggestedBudget = true;
    } else return null;
  } else if (budget) return null;

  if (combined && !tools.includes("searchMedicalPlans") && tools.length > 1) return null;
  if (tools.includes("searchMedicalPlans") || combined) {
    const { adults, children, childAges } = mergeStatedDetails([text]);
    if (
      (text.match(/\b\d+ adults?\b/gi)?.length ?? 0) !== 1 ||
      !adults ||
      children === undefined ||
      (children && childAges?.length !== children)
    )
      return null;
    if ((text.match(/\b(?:\d+|no) (?:children|child|kids?)\b/gi)?.length ?? 0) !== 1) return null;
    if (
      !tools.includes("searchInsuranceQuotes") &&
      mergeStatedDetails([text]).ageYears !== undefined
    )
      return null;
    state.members = { adults, children, ...(childAges && { childAges }) };
  }
  if (tools.includes("searchInsuranceQuotes")) {
    const products = productsForText(text).filter((p) => p.insuranceProduct);
    const product = products[0]?.insuranceProduct;
    if (!product || products.length !== 1) return null;
    const insured = normalized.match(
      /\b(?:worth|insured for|cover of|cover for|value of|insurance for)\s+(?:my |a )?#(\d+)/,
    );
    if (!insured) return null;
    const ages = [...normalized.matchAll(/\b(?:i am|i'm|my age is)\s+(\d{2})\b/g)];
    if (ages.length > 1) return null;
    const age = ages[0];
    if (product !== "phone" && !age) return null;
    state.insurance = {
      product,
      sumInsuredZar: value(insured[1]),
      ...(age && { ageYears: Number(age[1]) }),
    };
  }
  if (tools.includes("calculateCreditOptions")) {
    const principal = normalized.match(
      /\b(?:personal |car )?loan (?:of |for )?#(\d+) (?:over|for) (\d{1,3} (?:months?|years?))\b/,
    );
    if (!principal) return null;
    const termMonths = termMonthsIn(principal[2]);
    if (!termMonths) return null;
    state.loan = { principalZar: value(principal[1]), termMonths };
    if (!combined && income) value(income[1]);
  }
  if (used.size !== amounts.length || (!combined && !state.members && !state.insurance))
    return null;
  return state;
}

function edit(state: Selection, text: string): boolean {
  const command = text
    .trim()
    .toLowerCase()
    .replace(/[.!?]$/, "");
  const keep = command.match(
    /(?:,| and| but) keep (?:the )?(medical aid|(?:car|phone|life|contents|building) cover|loan)(?: unchanged)?$/,
  );
  const matches = (name: string) =>
    name === "medical aid"
      ? !!state.members
      : name === "loan"
        ? !!state.loan
        : name === state.insurance?.product + " cover";
  if (keep && !matches(keep[1])) return false;
  const change = keep ? command.slice(0, keep.index) : command;
  const only = change.match(
    /^(?:just show|what about|show|only) (?:the )?(medical aid|(?:car|phone|life|contents|building) cover|loan)(?: alone| only)?$/,
  );
  if (only && !keep && matches(only[1])) {
    if (only[1] !== "medical aid") delete state.members;
    if (only[1] !== "loan") delete state.loan;
    if (!only[1].endsWith(" cover")) delete state.insurance;
    delete state.budget;
    delete state.suggestedBudget;
    delete state.gpVisits;
    return true;
  }
  const drop = change.match(
    /^(?:drop|remove|exclude) (?:the )?(loan|(?:car|phone|life|contents|building) cover)$/,
  );
  if (drop && matches(drop[1]) && keep?.[1] !== drop[1]) {
    if (drop[1] === "loan") delete state.loan;
    else delete state.insurance;
    return true;
  }
  const adults = change.match(/^(?:make that|change to|we now have) (\d) adults?$/);
  if (adults && state.members && keep?.[1] !== "medical aid") {
    state.members.adults = Number(adults[1]);
    return true;
  }
  if (
    state.members &&
    /^(?:make that|we now have) \d+ (?:children|child|kids?) aged [\d, and]+$/.test(change)
  ) {
    const { children, childAges } = mergeStatedDetails([change]);
    if (!children || childAges?.length !== children || keep?.[1] === "medical aid") return false;
    state.members = { adults: state.members.adults, children, childAges };
    return true;
  }
  const visits = change.match(
    /^(?:what if (?:we|i) need|use|make that) (\d{1,2}) gp visits? (?:a|per) year$/,
  );
  if (visits && state.budget !== undefined) {
    state.gpVisits = Number(visits[1]);
    return true;
  }
  const term = change.match(
    /^(?:change (?:the )?(?:loan )?term to|use) (\d{1,3} (?:months?|years?))(?: instead)?$/,
  );
  if (term && state.loan && keep?.[1] !== "loan") {
    state.loan.termMonths = termMonthsIn(term[1]) ?? 0;
    return true;
  }
  const money = change.replace(amountPattern, "#");
  const amounts = randAmountsIn(change);
  if (amounts.length !== 1 || change.includes("#")) return false;
  if (
    state.budget !== undefined &&
    /^(?:our |the |change the )?(?:monthly )?budget (?:is now|is|to) #$/.test(money)
  ) {
    state.budget = amounts[0];
    delete state.suggestedBudget;
    return true;
  }
  if (state.loan && keep?.[1] !== "loan" && /^change (?:the )?loan amount to #$/.test(money)) {
    state.loan.principalZar = amounts[0];
    return true;
  }
  if (
    state.insurance &&
    !keep?.[1].endsWith(" cover") &&
    (/^(?:change|raise|reduce) (?:the )?(?:insured value|sum insured|cover) to #$/.test(money) ||
      (!state.members && !state.loan && money === "make that #"))
  ) {
    state.insurance.sumInsuredZar = amounts[0];
    return true;
  }
  return false;
}

// Rebuild from the most recent explicit comparison, never from assistant
// output. A different topic or an edit we cannot account for ends the replay.
export function comparisonPlan(texts: readonly string[]): Plan | null {
  for (let index = texts.length - 1; index >= 0; index--) {
    const state = initial(texts[index]);
    if (!state) continue;
    let result = compile(state);
    for (const text of texts.slice(index + 1)) {
      if (!result || !edit(state, text)) return null;
      result = compile(state);
    }
    return result;
  }
  return null;
}
