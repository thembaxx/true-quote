import { formatZar } from "@/lib/engine/money";

/** Details the user can add once and reuse across comparisons. */
export interface Profile {
  /** Province or region, used for network notes only. */
  location: string;
  selfEmployed: boolean;
  /** What the household spends on chronic medication each month. */
  chronicMonthlyZar: number;
}

export const DEFAULT_PROFILE: Profile = {
  location: "",
  selfEmployed: false,
  chronicMonthlyZar: 0,
};

export const PROVINCES = [
  "Eastern Cape",
  "Free State",
  "Gauteng",
  "KwaZulu-Natal",
  "Limpopo",
  "Mpumalanga",
  "Northern Cape",
  "North West",
  "Western Cape",
];

/** One line appended to the user's message so the assistant can caveat, not price. */
export function profileContext(profile: Profile): string {
  const parts: string[] = [];
  if (profile.location) parts.push(`location ${profile.location}`);
  if (profile.selfEmployed) parts.push("self-employed");
  if (profile.chronicMonthlyZar > 0) {
    parts.push(`chronic medication spend ${formatZar(profile.chronicMonthlyZar)} a month`);
  }
  if (parts.length === 0) return "";
  return `Profile: ${parts.join(", ")}.`;
}

/** Adds the profile details to the message the assistant receives. */
export function composeIntent(text: string, profile: Profile): string {
  const context = profileContext(profile);
  return context ? `${text}\n\n${context}` : text;
}

/** Short summary shown while the detail fields are closed. */
export function profileSummary(profile: Profile): string {
  const parts: string[] = [];
  if (profile.location) parts.push(profile.location);
  if (profile.selfEmployed) parts.push("self-employed");
  if (profile.chronicMonthlyZar > 0) {
    parts.push(`${formatZar(profile.chronicMonthlyZar)} chronic medication`);
  }
  return parts.length ? parts.join(", ") : "none set";
}
