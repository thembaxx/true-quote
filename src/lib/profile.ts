import { formatZar } from "@/lib/engine/money";

/** Details the user can add once and reuse across comparisons. */
export interface Profile {
  /** Province or region, used for network notes only. */
  location: string;
  selfEmployed: boolean;
  /** What the household spends on chronic medication each month. */
  chronicMonthlyZar: number;
  /** Date of birth as yyyy-mm-dd. Derives the policyholder's age for insurance pricing. */
  dateOfBirth?: string;
  /** Gross monthly income in ZAR. Sets a budget ceiling, never a premium. */
  monthlyIncomeZar?: number;
  /** Adults on the policy. Defaults to 1; each extra adult pays the adult-dependant rate. */
  adults?: number;
  /** Child dependants. Priced per child by the medical engine. */
  children?: number;
}

export const DEFAULT_PROFILE: Profile = {
  location: "",
  selfEmployed: false,
  chronicMonthlyZar: 0,
  dateOfBirth: "",
  monthlyIncomeZar: 0,
  adults: 1,
  children: 0,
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
  if (profile.dateOfBirth) parts.push(`date of birth ${profile.dateOfBirth}`);
  if (profile.monthlyIncomeZar && profile.monthlyIncomeZar > 0) {
    parts.push(`monthly income ${formatZar(profile.monthlyIncomeZar)} (budget ceiling only)`);
  }
  if (profile.adults !== undefined && profile.adults > 1) {
    parts.push(`${profile.adults} adults`);
  }
  if (profile.children !== undefined && profile.children > 0) {
    parts.push(`${profile.children} child dependants`);
  }
  if (parts.length === 0) return "";
  return `Profile: ${parts.join(", ")}.`;
}

/**
 * The profile in this tab's session storage. Reloading the tab keeps the
 * conversation and the intake draft for the session, so the details the
 * household already gave it must survive a reload too — but closing the tab
 * still clears them, as the Settings and Privacy copy promise. Cross-session
 * storage would need an explicit opt-in and updated privacy copy first.
 */
export const PROFILE_SESSION_KEY = "truequote.profile";

/** The slice of Web Storage the profile draft needs, so a check can pass a plain object. */
export interface ProfileStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function wholeAtLeast(value: unknown, min: number): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= min ? value : undefined;
}

function moneyAtLeastZero(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

/** One stored profile, field by field: anything malformed falls back to the default. */
export function parseStoredProfile(value: unknown): Profile {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ...DEFAULT_PROFILE };
  const raw = value as Record<string, unknown>;
  return {
    location: typeof raw.location === "string" ? raw.location : "",
    selfEmployed: raw.selfEmployed === true,
    chronicMonthlyZar: moneyAtLeastZero(raw.chronicMonthlyZar) ?? 0,
    dateOfBirth: typeof raw.dateOfBirth === "string" ? raw.dateOfBirth : "",
    monthlyIncomeZar: moneyAtLeastZero(raw.monthlyIncomeZar) ?? 0,
    adults: wholeAtLeast(raw.adults, 1) ?? 1,
    children: wholeAtLeast(raw.children, 0) ?? 0,
  };
}

/** The tab's stored profile, or null when none was kept. Never throws. */
export function readStoredProfile(storage: ProfileStorage): Profile | null {
  try {
    const raw = storage.getItem(PROFILE_SESSION_KEY);
    if (!raw) return null;
    return parseStoredProfile(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function writeStoredProfile(storage: ProfileStorage, profile: Profile): boolean {
  try {
    storage.setItem(PROFILE_SESSION_KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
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
  if (profile.monthlyIncomeZar && profile.monthlyIncomeZar > 0) {
    parts.push(`${formatZar(profile.monthlyIncomeZar)} income`);
  }
  if (profile.children !== undefined && profile.children > 0) {
    parts.push(`${profile.children} ${profile.children === 1 ? "child" : "children"}`);
  }
  return parts.length ? parts.join(", ") : "None set";
}
