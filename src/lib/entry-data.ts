export interface EntrySuggestion {
  id: "medical-aid" | "car-cover" | "personal-loan" | "credit-card";
  label: string;
  prompt: string;
}

export const ENTRY_SUGGESTIONS: readonly EntrySuggestion[] = [
  {
    id: "medical-aid",
    label: "Medical aid",
    prompt: "Compare medical aid for my household",
  },
  {
    id: "car-cover",
    label: "Car cover",
    prompt: "Compare car cover",
  },
  {
    id: "personal-loan",
    label: "Personal loan",
    prompt: "Compare a personal loan",
  },
  {
    id: "credit-card",
    label: "Credit card",
    prompt: "Compare credit cards",
  },
] as const;
