import type { FieldId, ToolName } from "@/lib/intake";

/**
 * Provider rules, by the moment their details matter.
 *
 * Client-safe on purpose: this list is small and data-only, so a sheet can read
 * it without pulling the rate tables or the engines into the browser bundle.
 * `check:intake` asserts it covers every provider in the rate tables.
 */
export type ProviderCategory = "medical" | "insurance" | "credit";

export interface ProviderRule {
  name: string;
  category: ProviderCategory;
  tools: readonly ToolName[];
  /** Extra fields asked before this provider can be quoted. */
  beforeQuote: readonly FieldId[];
  /** Fields that sharpen the quote at the moment it is locked. */
  beforeLock: readonly FieldId[];
}

export const PROVIDERS: readonly ProviderRule[] = [
  {
    name: "Bonitas",
    category: "medical",
    tools: ["searchMedicalPlans", "planMedicalYear"],
    beforeQuote: [],
    // Province changes the network note; chronic spend changes the annual gap.
    beforeLock: ["province", "chronicSpend"],
  },
  {
    name: "Discovery Health",
    category: "medical",
    tools: ["searchMedicalPlans", "planMedicalYear"],
    beforeQuote: [],
    beforeLock: ["province", "chronicSpend"],
  },
  {
    name: "Momentum Health",
    category: "medical",
    tools: ["searchMedicalPlans", "planMedicalYear"],
    beforeQuote: [],
    beforeLock: ["province", "chronicSpend"],
  },
  {
    name: "Medihelp",
    category: "medical",
    tools: ["searchMedicalPlans", "planMedicalYear"],
    beforeQuote: [],
    beforeLock: ["province", "chronicSpend"],
  },
  {
    name: "Bestmed",
    category: "medical",
    tools: ["searchMedicalPlans", "planMedicalYear"],
    beforeQuote: [],
    beforeLock: ["province", "chronicSpend"],
  },
  {
    name: "Ackermans",
    category: "insurance",
    tools: ["searchInsuranceQuotes"],
    beforeQuote: [],
    beforeLock: [],
  },
  {
    name: "OUTsurance",
    category: "insurance",
    tools: [],
    beforeQuote: [],
    beforeLock: [],
  },
  {
    name: "King Price",
    category: "insurance",
    tools: [],
    beforeQuote: [],
    beforeLock: [],
  },
  {
    name: "Santam",
    category: "insurance",
    tools: [],
    beforeQuote: [],
    beforeLock: [],
  },
  {
    name: "Naked",
    category: "insurance",
    tools: [],
    beforeQuote: [],
    beforeLock: [],
  },
  {
    name: "Capitec",
    category: "credit",
    tools: ["calculateCreditOptions"],
    beforeQuote: [],
    // Lenders assess self-employment differently, so the caveat belongs at lock.
    beforeLock: ["selfEmployed"],
  },
  {
    name: "GoTyme",
    category: "credit",
    // Recognise the name for on-device loan checks only.
    tools: [],
    beforeQuote: [],
    beforeLock: [],
  },
  {
    name: "Nedbank",
    category: "credit",
    tools: ["calculateCreditOptions"],
    beforeQuote: [],
    beforeLock: ["selfEmployed"],
  },
  {
    name: "FNB",
    category: "credit",
    tools: ["calculateCreditOptions"],
    beforeQuote: [],
    beforeLock: ["selfEmployed"],
  },
  {
    name: "Absa",
    category: "credit",
    // Quote checks only until a monthly service fee is sourced.
    tools: [],
    beforeQuote: [],
    beforeLock: ["selfEmployed"],
  },
  {
    name: "Standard Bank",
    category: "credit",
    tools: ["calculateHomeLoanOptions"],
    beforeQuote: [],
    beforeLock: ["selfEmployed"],
  },
];

const PROVIDER_BY_NAME = new Map(PROVIDERS.map((rule) => [rule.name.toLowerCase(), rule]));

/** The rule for a provider named in the turn, if it is one the desk quotes. */
export function providerRule(name: string): ProviderRule | null {
  return PROVIDER_BY_NAME.get(name.trim().toLowerCase()) ?? null;
}

/** The providers the person named in this turn. */
export function providersInText(text: string): ProviderRule[] {
  const lower = text.toLowerCase();
  return PROVIDERS.filter((rule) => lower.includes(rule.name.toLowerCase()));
}

/** Extra fields a named provider adds before it is quoted. */
export function providerQuoteFields(text: string): FieldId[] {
  const fields = new Set<FieldId>();
  for (const rule of providersInText(text)) {
    for (const field of rule.beforeQuote) fields.add(field);
  }
  return [...fields];
}

/** Fields a provider wants at lock time, asked in the Lock Quote sheet. */
export function providerLockFields(name: string): FieldId[] {
  return [...(providerRule(name)?.beforeLock ?? [])];
}
