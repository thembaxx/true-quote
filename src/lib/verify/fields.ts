/**
 * The offer-field registry: the single list of structured attributes a
 * priced card may copy from a rate-table row, shared by the two modules
 * that must agree on it — the deterministic builder (which copies fields
 * onto cards) and the grounding verifier (which checks them). Before this
 * registry each list was re-typed per module, so adding an attribute meant
 * finding every copy; now it is added here once and the builder and the
 * verifier pick it up together. Card prop types and catalog schemas stay
 * typed in their own modules (the compiler enforces those), and RateRow's
 * shape stays explicit in grounding.ts for the same reason.
 *
 * Pure data, no imports: grounding.ts can still run anywhere.
 */

export interface OfferAttributeDef {
  /** Tool-row and card-prop field name. */
  key: string;
  /** Human label for verifier messages. */
  label: string;
}

/** Every numeric attribute a priced card may display, with its check label. */
export const OFFER_NUMERIC_ATTRIBUTES: readonly OfferAttributeDef[] = [
  { key: "excessZar", label: "Excess" },
  { key: "annualPremiumZar", label: "Annual premium" },
  { key: "annualZar", label: "Annual amount" },
  { key: "totalCostZar", label: "Total cost of credit" },
  { key: "gpCoverPct", label: "GP cover share" },
  { key: "specialistCoverPct", label: "Specialist cover share" },
  { key: "dayClinicCoverPct", label: "Day clinic cover share" },
  { key: "admissionCoverPct", label: "Hospital cover share" },
  { key: "chronicMedsCoverPct", label: "Chronic medicine cover share" },
  { key: "annualRatePct", label: "Interest rate" },
  { key: "monthlyInstalmentZar", label: "Instalment" },
  { key: "monthlyServiceFeeZar", label: "Service fee" },
  { key: "monthlyCreditLifeZar", label: "Credit life" },
  { key: "initiationFeeZar", label: "Initiation fee" },
  { key: "lateJoinerPenaltyZar", label: "Late-joiner penalty" },
  { key: "lateJoinerPenaltyPct", label: "Late-joiner penalty share" },
  { key: "totalRepayableZar", label: "Total repayable" },
  { key: "monthsToSettle", label: "Months to settle" },
  { key: "monthlyFeeZar", label: "Account fee" },
  { key: "minLimitZar", label: "Lowest limit" },
  { key: "maxLimitZar", label: "Highest limit" },
  { key: "impactZar", label: "Impact" },
  { key: "gpCopayZar", label: "GP co-payment" },
  { key: "specialistCopayZar", label: "Specialist co-payment" },
  { key: "admissionCopayZar", label: "Hospital admission co-payment" },
];

/** String attributes a card may copy verbatim from its row. */
export const OFFER_STRING_ATTRIBUTES: readonly OfferAttributeDef[] = [
  { key: "dayToDayNote", label: "Day-to-day note" },
  { key: "waitingPeriodNote", label: "Waiting-period note" },
  { key: "impactLabel", label: "Impact label" },
];

/**
 * Keys a later tool call may fill into an earlier row for the same product
 * (monthly search, then the year plan): every copyable attribute plus the
 * boolean/enum/string extras. Price, provider, name and fine print are
 * deliberately absent — a later row must not rewrite them.
 */
export const OFFER_GAP_FILL_KEYS: readonly string[] = [
  ...OFFER_NUMERIC_ATTRIBUTES.map((def) => def.key),
  ...OFFER_STRING_ATTRIBUTES.map((def) => def.key),
  "withinBudget",
  "tier",
  "highlight",
];

/**
 * The priced offer card types, one per category ask. The builder emits the
 * type its tool prices; the verifier and the inline projection check every
 * one of them against its tool row exactly as they checked the single card
 * these replaced. `desiredLimitZar` is deliberately absent from the numeric
 * attributes: it is a top-level search figure the limit widget marks, not a
 * row attribute a card copies.
 */
export const OFFER_CARD_TYPES: readonly string[] = [
  "MedicalAidCard",
  "InsuranceCard",
  "PersonalLoanCard",
  "CreditCardLimitCard",
  "CreditCardPayoffCard",
  "HomeLoanCard",
];

/** Attribute keys the builder copies per tool, by registry subset. */
export const BUILDER_ATTRIBUTE_KEYS = {
  insurance: ["excessZar", "annualPremiumZar"],
  credit: [
    "annualRatePct",
    "monthlyInstalmentZar",
    "monthlyServiceFeeZar",
    "monthlyCreditLifeZar",
    "initiationFeeZar",
    "impactZar",
    "totalCostZar",
    "totalRepayableZar",
  ],
  creditCard: [
    "annualRatePct",
    "monthlyFeeZar",
    "monthsToSettle",
    "totalCostZar",
    "totalRepayableZar",
  ],
  creditCardLimit: ["annualRatePct", "monthlyFeeZar", "minLimitZar", "maxLimitZar"],
  homeLoan: [
    "annualRatePct",
    "initiationFeeZar",
    "monthlyFeeZar",
    "totalCostZar",
    "totalRepayableZar",
  ],
  medical: [
    "gpCoverPct",
    "specialistCoverPct",
    "dayClinicCoverPct",
    "admissionCoverPct",
    "chronicMedsCoverPct",
    "lateJoinerPenaltyPct",
    "lateJoinerPenaltyZar",
    "gpCopayZar",
    "specialistCopayZar",
    "admissionCopayZar",
    "impactZar",
  ],
} as const;
