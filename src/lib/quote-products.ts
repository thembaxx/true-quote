/** Products that can run entirely on this device. Never substitute a model tool
 * or a generic provider rate for a missing agreement or table row. */
export const quoteProducts = {
  "insurance-quote": {
    label: "Check my insurance quotes",
    terms: "policy premiums excess",
    category: "insurance",
    source: "agreement",
    engine: "policy",
    match:
      /\b(?:check|compare) (?:my|our|these) (?:(?:car|vehicle|building|home|contents|life|phone|cellphone) )?insurance quotes?\b/i,
  },
  "home-agreement": {
    label: "Check my home loan quote",
    terms: "home loan agreement",
    category: "credit",
    engine: "mortgage",
    source: "agreement",
    match:
      /\b(?:(?:home loan|bond|mortgage) (?:agreement|statement)|(?:my |check (?:a |my )?)(?:home loan|bond|mortgage) quote|absa (?:home loans?|bonds?|mortgages?)|(?:home loan|bond|mortgage) (?:at|with) (?:an? )?\d+(?:[.,]\d+)?%)/i,
  },
  "loan-agreement": {
    label: "Check my personal loan quote",
    terms: "agreement fees credit life",
    category: "credit",
    engine: "agreement",
    source: "agreement",
    match:
      /\b(?<!home |vehicle |car |auto |motor |student |business |consolidation )(?:(?:my |check (?:a |my )?)?(?:personal )?loan (?:agreement|statement)|(?:my |check (?:a |my )?)(?:personal )?loan quote|gotyme (?:personal )?loans?|(?:personal )?loan (?:at|with) (?:an? )?\d+(?:[.,]\d+)?%)/i,
  },
  "card-statement": {
    label: "Check my card statement",
    terms: "credit balance interest",
    category: "credit",
    engine: "statement",
    source: "agreement",
    match:
      /\b(?:(?:credit )?card statement|(?:my |check my )?credit card (?:agreement|at \d+(?:[.,]\d+)?%)|(?:pay off|settle) my (?:\w+ )?credit card\b)/i,
  },
  "vehicle-finance": {
    label: "Vehicle finance",
    terms: "car loan motor balloon",
    category: "credit",
    engine: "residual",
    source: "agreement",
    match:
      /\b(?:(?:car|auto|vehicle|motor) (?:loans?|financ(?:e|ing))|financ(?:e|ing) (?:my |a |the )?(?:new |used )?(?:car|vehicle)|balloon payments?|buy (?:a |my )?(?:new |used )?car (?:on finance|for R\s*\d+)|voertuigfinansiering|motorlening)\b/i,
  },
  "debt-consolidation": {
    label: "Debt consolidation",
    terms: "combine debt repayments",
    category: "credit",
    engine: "settlements",
    source: "agreement",
    match:
      /\b(?:(?:debt |loan )?consolidation|consolidat(?:e|ing) (?:my |our |these |all |two |three |\d+ )*(?:debts?|loans?|credit|payments?|accounts?)|combin(?:e|ing) (?:my |our )?(?:debts|loans)|skuldkonsolidasie)\b/i,
  },
  "funeral-cover": {
    label: "Funeral cover",
    terms: "family funeral policy burial",
    category: "insurance",
    engine: "benefit",
    source: "published",
    match:
      /\b(?:funeral (?:plans?|polic(?:y|ies)|insurance|cover|quotes?)|(?:cover|insurance) for (?:a |my )?funeral|begrafnisdekking|begrafnispolis)\b/i,
  },
  "gap-cover": {
    label: "Gap cover",
    terms: "medical shortfall",
    category: "insurance",
    engine: "plan",
    source: "published",
    match: /\bgap[- ](?:cover|insurance|polic(?:y|ies)|plans?)\b/i,
  },
} as const;
export type QuoteKind = keyof typeof quoteProducts;
export const quoteKinds = Object.keys(quoteProducts) as QuoteKind[];
export function localTurn(message: { metadata?: unknown }) {
  return (message.metadata as { quoteCheck?: unknown } | undefined)?.quoteCheck === true;
}
