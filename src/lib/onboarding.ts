import { formatZar } from "@/lib/engine/money";
import type { IntakeAnswers } from "@/lib/intake";

/**
 * Zero-signup onboarding calibration: the three-step opening setup that dials
 * in a first comparison without asking for anything identifying. The saved
 * calibration lives on this device only (localStorage), and completing the
 * flow also writes it to the URL so a setup can be shared or restored from a
 * link. URL params win over the stored copy on load.
 *
 * Every field here maps to a real tool input or to a prompt phrase the entry
 * suggestions already use. Fields the engines cannot price (selectable excess
 * tiers, fixed-vs-linked loan rates, card earn rates) are deliberately absent:
 * onboarding must never promise a figure the rate tables do not carry.
 */

export type OnboardingCategory = "medical" | "car" | "loan" | "card";
export type MedicalPriority = "lowest-premium" | "zero-copayment" | "day-to-day";
export type CardIntent = "limit" | "payoff";
export type CatchId = "excess" | "network" | "waiting" | "copayment" | "initiation" | "fees";

export interface OnboardingCalibration {
  category: OnboardingCategory;
  /** Medical aid household. Defaults ride the entry-chip baseline (2/2). */
  adults: number;
  children: number;
  priority: MedicalPriority;
  /** Car cover value; the insurance engine's sumInsuredZar. */
  valueZar: number;
  /** Personal loan principal and term. */
  amountZar: number;
  termMonths: number;
  /** Credit card ask: open at a limit, or settle a balance. */
  cardIntent: CardIntent;
  limitZar: number;
  balanceZar: number;
  paymentZar: number;
  /** Catch emphasis picks. Emphasis only — they never hide a card's catch. */
  catches: CatchId[];
}

export interface StoredOnboarding {
  done: boolean;
  calibration: OnboardingCalibration | null;
}

export const ONBOARDING_STORAGE_KEY = "truequote.onboarding";

/**
 * In-progress setup draft, session-scoped like the intake and what-if drafts:
 * closing the setup mid-flow (Escape, scrim, ✕) keeps the dials for the next
 * open in this tab instead of silently discarding them. Cleared on complete;
 * a calibration arriving by link clears it too, so the link wins.
 */
export const ONBOARDING_DRAFT_KEY = "truequote.onboarding-draft";

export const ONBOARDING_METRICS_STORAGE_KEY = "truequote.onboardingMetrics";

/**
 * Local funnel counters: how often the setup was shown, how far people got,
 * and how it ended. Counts only — no answers, no identifiers, nothing leaves
 * the device. This is the drop-off-by-step signal kept privacy-shaped.
 */
export interface OnboardingMetrics {
  shown: number;
  step1: number;
  step2: number;
  step3: number;
  completed: number;
  skipped: number;
}

export const EMPTY_ONBOARDING_METRICS: OnboardingMetrics = {
  shown: 0,
  step1: 0,
  step2: 0,
  step3: 0,
  completed: 0,
  skipped: 0,
};

export type OnboardingMetricEvent = "shown" | "step1" | "step2" | "step3" | "completed" | "skipped";

function sanitizeCount(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number.NaN;
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(999_999, Math.floor(parsed)) : 0;
}

export function parseOnboardingMetrics(value: unknown): OnboardingMetrics {
  if (!value || typeof value !== "object") return { ...EMPTY_ONBOARDING_METRICS };
  const record = value as Record<string, unknown>;
  return {
    shown: sanitizeCount(record.shown),
    step1: sanitizeCount(record.step1),
    step2: sanitizeCount(record.step2),
    step3: sanitizeCount(record.step3),
    completed: sanitizeCount(record.completed),
    skipped: sanitizeCount(record.skipped),
  };
}

export function readOnboardingMetrics(storage: OnboardingStorage): OnboardingMetrics {
  try {
    const raw = storage.getItem(ONBOARDING_METRICS_STORAGE_KEY);
    return raw
      ? parseOnboardingMetrics(JSON.parse(raw) as unknown)
      : { ...EMPTY_ONBOARDING_METRICS };
  } catch {
    return { ...EMPTY_ONBOARDING_METRICS };
  }
}

export function recordOnboardingMetric(
  storage: OnboardingStorage,
  event: OnboardingMetricEvent,
): OnboardingMetrics {
  const next = { ...readOnboardingMetrics(storage) };
  next[event] += 1;
  try {
    storage.setItem(ONBOARDING_METRICS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // A refused store only costs the counter for this visit.
  }
  return next;
}

export const DEFAULT_ONBOARDING_CALIBRATION: OnboardingCalibration = {
  category: "medical",
  adults: 2,
  children: 2,
  priority: "lowest-premium",
  valueZar: 250_000,
  amountZar: 50_000,
  termMonths: 36,
  cardIntent: "limit",
  limitZar: 20_000,
  balanceZar: 5_000,
  paymentZar: 1_000,
  catches: [],
};

/** The catches a category can honestly lead with, in display order. */
export const CATCHES_FOR_CATEGORY: Record<OnboardingCategory, readonly CatchId[]> = {
  medical: ["copayment", "network", "waiting"],
  car: ["excess"],
  loan: ["initiation"],
  card: ["fees"],
};

export const CATCH_LABELS: Record<CatchId, string> = {
  excess: "High excesses",
  network: "Network hospital restrictions",
  waiting: "Waiting periods",
  copayment: "Hospital co-payments",
  initiation: "Initiation fees",
  fees: "Monthly fees & interest",
};

const CATCH_PHRASES: Record<CatchId, string> = {
  excess: "Lead with the excess on each quote.",
  network: "Flag network hospital restrictions first.",
  waiting: "Flag waiting periods first.",
  copayment: "Lead with hospital co-payments.",
  initiation: "Lead with the once-off initiation fee.",
  fees: "Lead with monthly fees and interest.",
};

const PRIORITY_PHRASES: Record<MedicalPriority, string> = {
  "lowest-premium": "Lead with the lowest monthly premium.",
  "zero-copayment": "Highlight plans with zero hospital co-payment.",
  "day-to-day": "Highlight plans with day-to-day cover.",
};

const CATEGORIES: readonly OnboardingCategory[] = ["medical", "car", "loan", "card"];
const PRIORITIES: readonly MedicalPriority[] = ["lowest-premium", "zero-copayment", "day-to-day"];
const ALL_CATCHES: readonly CatchId[] = [
  "excess",
  "network",
  "waiting",
  "copayment",
  "initiation",
  "fees",
];

function isCategory(value: unknown): value is OnboardingCategory {
  return typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number(value.replace(/[^\d.]/g, ""))
        : Number.NaN;
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function sanitizeCatches(value: unknown, category: OnboardingCategory): CatchId[] {
  const allowed = CATCHES_FOR_CATEGORY[category];
  const raw: unknown[] = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",")
      : [];
  const picked = raw
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter((item): item is CatchId => (ALL_CATCHES as readonly string[]).includes(item));
  return allowed.filter((catchId) => picked.includes(catchId));
}

/** A full calibration from any partial, with out-of-range values clamped to the engine schemas. */
export function resolveCalibration(
  partial: Partial<OnboardingCalibration> | null | undefined,
): OnboardingCalibration {
  const base = DEFAULT_ONBOARDING_CALIBRATION;
  const category = isCategory(partial?.category) ? partial.category : base.category;
  return {
    category,
    adults: clampInt(partial?.adults, 1, 6, base.adults),
    children: clampInt(partial?.children, 0, 10, base.children),
    priority: PRIORITIES.includes(partial?.priority as MedicalPriority)
      ? (partial?.priority as MedicalPriority)
      : base.priority,
    valueZar: clampInt(partial?.valueZar, 1_000, 100_000_000, base.valueZar),
    amountZar: clampInt(partial?.amountZar, 1_000, 500_000, base.amountZar),
    termMonths: clampInt(partial?.termMonths, 6, 72, base.termMonths),
    cardIntent: partial?.cardIntent === "payoff" ? "payoff" : base.cardIntent,
    limitZar: clampInt(partial?.limitZar, 100, 1_000_000, base.limitZar),
    balanceZar: clampInt(partial?.balanceZar, 100, 1_000_000, base.balanceZar),
    paymentZar: clampInt(partial?.paymentZar, 100, 1_000_000, base.paymentZar),
    catches: sanitizeCatches(partial?.catches, category),
  };
}

/**
 * The shareable snapshot. Only the fields the chosen category prices ride
 * along, so a medical link never carries a stray loan amount.
 */
export function calibrationToSearchParams(calibration: OnboardingCalibration): URLSearchParams {
  const cal = resolveCalibration(calibration);
  const params = new URLSearchParams({ category: cal.category });
  if (cal.category === "medical") {
    params.set("adults", String(cal.adults));
    params.set("children", String(cal.children));
    params.set("priority", cal.priority);
  } else if (cal.category === "car") {
    params.set("value", String(cal.valueZar));
  } else if (cal.category === "loan") {
    params.set("amount", String(cal.amountZar));
    params.set("term", String(cal.termMonths));
  } else {
    params.set("intent", cal.cardIntent);
    if (cal.cardIntent === "limit") {
      params.set("limit", String(cal.limitZar));
    } else {
      params.set("balance", String(cal.balanceZar));
      params.set("payment", String(cal.paymentZar));
    }
  }
  if (cal.catches.length > 0) params.set("catches", cal.catches.join(","));
  return params;
}

/** Parse a calibration out of a query string. Null when no valid category rides along. */
export function parseOnboardingParams(
  search: string | URLSearchParams,
): OnboardingCalibration | null {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const category = params.get("category");
  if (!isCategory(category)) return null;
  const num = (key: string): number | undefined => {
    const raw = params.get(key);
    if (raw === null || raw.trim() === "") return undefined;
    const parsed = Number(raw.replace(/[^\d.]/g, ""));
    return Number.isFinite(parsed) ? parsed : undefined;
  };
  const priorityRaw = params.get("priority");
  const priority = PRIORITIES.includes(priorityRaw as MedicalPriority)
    ? (priorityRaw as MedicalPriority)
    : undefined;
  return resolveCalibration({
    category,
    adults: num("adults"),
    children: num("children"),
    priority,
    valueZar: num("value"),
    amountZar: num("amount"),
    termMonths: num("term"),
    cardIntent: params.get("intent") === "payoff" ? "payoff" : undefined,
    limitZar: num("limit"),
    balanceZar: num("balance"),
    paymentZar: num("payment"),
    catches: sanitizeCatches(params.get("catches"), category),
  });
}

export interface OnboardingStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function parseStoredOnboarding(value: unknown): StoredOnboarding | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.done !== "boolean") return null;
  const calibration =
    record.calibration && typeof record.calibration === "object"
      ? resolveCalibration(record.calibration as Partial<OnboardingCalibration>)
      : null;
  return { done: record.done, calibration };
}

export function readStoredOnboarding(storage: OnboardingStorage): StoredOnboarding | null {
  try {
    const raw = storage.getItem(ONBOARDING_STORAGE_KEY);
    return raw ? parseStoredOnboarding(JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

export function writeStoredOnboarding(
  storage: OnboardingStorage,
  value: StoredOnboarding,
): boolean {
  try {
    storage.setItem(
      ONBOARDING_STORAGE_KEY,
      JSON.stringify({
        done: value.done,
        calibration: value.calibration ? resolveCalibration(value.calibration) : null,
      }),
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * The same answers in the intake registry's names, so onboarding feeds the
 * machinery that already prices a comparison instead of a parallel format.
 */
export function onboardingToIntakeAnswers(calibration: OnboardingCalibration): IntakeAnswers {
  const cal = resolveCalibration(calibration);
  switch (cal.category) {
    case "medical":
      return { adults: cal.adults, children: cal.children };
    case "car":
      return { sumInsured: cal.valueZar };
    case "loan":
      return { loanAmount: cal.amountZar, loanTerm: cal.termMonths };
    case "card":
      return cal.cardIntent === "limit"
        ? { cardLimit: cal.limitZar }
        : { cardBalance: cal.balanceZar, cardPayment: cal.paymentZar };
  }
}

/**
 * The prompt the structured setup fills into the composer. Same worked-example
 * voice as the entry suggestions: figures the person just chose, in words they
 * can edit before sending. Catch picks become emphasis phrases only.
 */
export function onboardingPrompt(calibration: OnboardingCalibration): string {
  const cal = resolveCalibration(calibration);
  const catchPhrases = cal.catches.map((catchId) => CATCH_PHRASES[catchId]);
  const withCatches = (lead: string): string =>
    catchPhrases.length > 0 ? `${lead} ${catchPhrases.join(" ")}` : lead;

  switch (cal.category) {
    case "medical": {
      const adults = cal.adults === 1 ? "1 adult" : `${cal.adults} adults`;
      const children =
        cal.children === 0
          ? "no children"
          : cal.children === 1
            ? "1 child"
            : `${cal.children} children`;
      return withCatches(
        `Compare medical aid for ${adults} and ${children}. ${PRIORITY_PHRASES[cal.priority]}`,
      );
    }
    case "car":
      return withCatches(`Compare car cover for a car worth ${formatZar(cal.valueZar)}.`);
    case "loan":
      return withCatches(
        `Compare a personal loan of ${formatZar(cal.amountZar)} over ${cal.termMonths} months.`,
      );
    case "card":
      if (cal.cardIntent === "limit") {
        return withCatches(`Compare credit cards with a ${formatZar(cal.limitZar)} limit.`);
      }
      return withCatches(
        `I owe ${formatZar(cal.balanceZar)} on a credit card, paying ${formatZar(cal.paymentZar)} a month. Show what it costs to settle.`,
      );
  }
}
