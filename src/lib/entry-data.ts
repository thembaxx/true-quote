import { formatZar } from "@/lib/engine/money";

export interface EntrySuggestion {
  id: "medical-aid" | "car-cover" | "personal-loan" | "credit-card";
  label: string;
  prompt: string;
}

export const ENTRY_SUGGESTIONS: readonly EntrySuggestion[] = [
  {
    id: "medical-aid",
    label: "Medical aid",
    prompt: "Compare medical aid for 2 adults and 2 children in Gauteng.",
  },
  {
    id: "car-cover",
    label: "Car cover",
    prompt: `Compare car cover for a car worth ${formatZar(250_000)}.`,
  },
  {
    id: "personal-loan",
    label: "Personal loan",
    prompt: `Compare a personal loan of ${formatZar(50_000)} over 36 months.`,
  },
  {
    id: "credit-card",
    label: "Credit card",
    prompt: `Compare credit cards with a ${formatZar(20_000)} limit.`,
  },
] as const;
