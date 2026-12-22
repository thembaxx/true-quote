import { formatZar } from "@/lib/engine/money";

/**
 * Entry screen data. Amounts here are editable example inputs inside the
 * worked prompts, never quotes or rates. One variable per figure so the chip
 * label, the filled prompt and the sample-data notice always agree.
 */
export const ENTRY_HOUSEHOLD = { adults: 2, children: 2, region: "Gauteng" } as const;
export const ENTRY_CAR_VALUE_ZAR = 250_000;
export const ENTRY_LOAN_PRINCIPAL_ZAR = 50_000;
export const ENTRY_LOAN_TERM_MONTHS = 36;
export const ENTRY_CARD_LIMIT_ZAR = 20_000;

export interface EntrySuggestion {
  id: string;
  label: string;
  detail: string;
  prompt: string;
}

export const ENTRY_SUGGESTIONS: readonly EntrySuggestion[] = [
  {
    id: "medical-aid",
    label: "Medical aid",
    detail: `${ENTRY_HOUSEHOLD.adults} adults · ${ENTRY_HOUSEHOLD.children} children`,
    prompt: `Compare medical aid for ${ENTRY_HOUSEHOLD.adults} adults and ${ENTRY_HOUSEHOLD.children} children in ${ENTRY_HOUSEHOLD.region}.`,
  },
  {
    id: "car-cover",
    label: "Car cover",
    detail: formatZar(ENTRY_CAR_VALUE_ZAR),
    prompt: `Compare car cover for a car worth ${formatZar(ENTRY_CAR_VALUE_ZAR)}.`,
  },
  {
    id: "personal-loan",
    label: "Personal loan",
    detail: `${formatZar(ENTRY_LOAN_PRINCIPAL_ZAR)} · ${ENTRY_LOAN_TERM_MONTHS} months`,
    prompt: `Compare a personal loan of ${formatZar(ENTRY_LOAN_PRINCIPAL_ZAR)} over ${ENTRY_LOAN_TERM_MONTHS} months.`,
  },
  {
    id: "credit-card",
    label: "Credit card",
    detail: `${formatZar(ENTRY_CARD_LIMIT_ZAR)} limit`,
    prompt: `Compare credit cards with a ${formatZar(ENTRY_CARD_LIMIT_ZAR)} limit.`,
  },
] as const;

/**
 * Prompt ideas for the suggestion pills above the entry composer, grouped into
 * the rounds the welcome screen cycles through. Each is a worked example the
 * person can edit before sending; choosing one only fills the composer.
 */
export interface NewChatSuggestionRound {
  id: string;
  suggestions: readonly EntrySuggestion[];
}

export const NEW_CHAT_SUGGESTION_ROUNDS: readonly NewChatSuggestionRound[] = [
  {
    id: "cover-and-car",
    suggestions: [ENTRY_SUGGESTIONS[0], ENTRY_SUGGESTIONS[1]],
  },
  {
    id: "borrowing",
    suggestions: [ENTRY_SUGGESTIONS[2], ENTRY_SUGGESTIONS[3]],
  },
  {
    id: "family-protection",
    suggestions: [
      {
        id: "hospital-plan",
        label: "Hospital plan",
        detail: `${ENTRY_HOUSEHOLD.adults} adults`,
        prompt: `Compare hospital plans for ${ENTRY_HOUSEHOLD.adults} adults in ${ENTRY_HOUSEHOLD.region}.`,
      },
      {
        id: "life-cover",
        label: "Life cover",
        detail: `${ENTRY_HOUSEHOLD.children} children`,
        prompt: `Compare life cover for ${ENTRY_HOUSEHOLD.adults} adults with ${ENTRY_HOUSEHOLD.children} children.`,
      },
    ],
  },
] as const;

export const ENTRY_LEGAL_LINKS = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Help", href: "/help" },
  { label: "Data Usage", href: "/data-usage" },
  { label: "Accessibility", href: "/accessibility" },
] as const;

export const ENTRY_SAMPLE_NOTICE =
  "Sample prompts: amounts are editable examples, not quotes." as const;
// Figures that must agree, checked wherever this module loads.
console.assert(ENTRY_SUGGESTIONS.length === 4, "entry suggestions must number 4");
console.assert(ENTRY_LEGAL_LINKS.length === 4, "entry legal links must number 4");
console.assert(
  ENTRY_SUGGESTIONS[1].prompt.includes(formatZar(ENTRY_CAR_VALUE_ZAR)),
  "car prompt must carry the car value figure",
);
console.assert(
  ENTRY_SUGGESTIONS[2].prompt.includes(formatZar(ENTRY_LOAN_PRINCIPAL_ZAR)) &&
    ENTRY_SUGGESTIONS[2].prompt.includes(String(ENTRY_LOAN_TERM_MONTHS)),
  "loan prompt must carry principal and term",
);
console.assert(
  ENTRY_SUGGESTIONS[3].prompt.includes(formatZar(ENTRY_CARD_LIMIT_ZAR)),
  "card prompt must carry the card limit figure",
);
console.assert(
  new Set(ENTRY_SUGGESTIONS.map((suggestion) => suggestion.prompt)).size ===
    ENTRY_SUGGESTIONS.length,
  "entry prompts must be distinct",
);
console.assert(
  NEW_CHAT_SUGGESTION_ROUNDS.every(
    (round) => new Set(round.suggestions.map((suggestion) => suggestion.prompt)).size === 2,
  ),
  "each suggestion round must show two distinct prompt ideas",
);
