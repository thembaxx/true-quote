import { formatZar } from "@/lib/engine/money";
import { INSURANCE_PRODUCTS } from "@/lib/products";

/**
 * Saved checks: comparisons the reader runs again and again, offered once the
 * pattern is real, then reopened from the composer.
 *
 * The count is the whole detection mechanism, and it never leaves this device.
 * A fingerprint is the category plus the core pricing slots a turn ran on
 * (household shape, cover sum, loan principal and term). Age, budgets, child
 * ages and provider lists are deliberately not slots: age and budget are the
 * values the assumption chips already refuse to state, and a check named by
 * them would tempt a rerun to price a different person than the one asking.
 * No prompt text is ever stored: the label, detail and fill text are built
 * here from the slots alone, so what sits in storage is a shape, not a story.
 *
 * A saved check is an intent with its slots filled, never a cached answer.
 * Reopening one fills the composer for editing; the engines price it afresh
 * and the grounding check still decides what may be shown. Every rule here is
 * a pure function over plain data; storage is the only browser-shaped part.
 */

export type SavedCheckCategory = "medical" | "insurance" | "credit" | "household";

/** One priced tool call in a turn, as the fingerprint reads it. */
export interface ToolCallInputs {
  tool: string;
  inputs: Record<string, unknown>;
}

/** The repeatable shape of one comparison: who asks, in the slots that price it. */
export interface CheckFingerprint {
  key: string;
  category: SavedCheckCategory;
  /** Plain words for the menu row and the offer, built from the slots. */
  label: string;
  detail: string;
  /** The composer text a saved check fills, ready to edit before it sends. */
  fillText: string;
}

/** How often one fingerprint has been priced, on this device only. */
export interface RepeatRecord {
  key: string;
  category: SavedCheckCategory;
  label: string;
  detail: string;
  fillText: string;
  count: number;
  lastSeenAt: number;
  /** Turn ids already counted, so a replay or remount cannot count twice. */
  countedTurnIds: string[];
  /** When the offer was last waved away, or null while it may still be shown. */
  dismissedAt: number | null;
}

/** A kept comparison intent, newest first on the shelf. */
export interface SavedCheck {
  key: string;
  category: SavedCheckCategory;
  label: string;
  detail: string;
  fillText: string;
  savedAt: number;
}

export interface SavedChecksState {
  records: Record<string, RepeatRecord>;
  checks: SavedCheck[];
  /** True once any saved check has been reopened from the composer. */
  invoked: boolean;
}

export function emptySavedChecksState(): SavedChecksState {
  return { records: {}, checks: [], invoked: false };
}

/** Three priced comparisons of the same shape is a habit, not a coincidence. */
export const REPEAT_CHECK_THRESHOLD = 3;

/** A waved-away offer stays quiet for a month, then has to earn its place again. */
export const REPEAT_CHECK_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;

/** Counts and kept checks age out, so stored shapes do not sit forever. */
export const SAVED_CHECK_TTL_MS = 90 * 24 * 60 * 60 * 1000;

/** Six checks still list at a glance above a phone composer. */
export const MAX_SAVED_CHECKS = 6;

/** Counted turn ids kept per fingerprint: enough to make replays idempotent. */
const MAX_COUNTED_TURNS = 50;

const CATEGORIES: readonly SavedCheckCategory[] = ["medical", "insurance", "credit", "household"];

const isCategory = (value: unknown): value is SavedCheckCategory =>
  typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function whole(value: unknown): number | null {
  const number =
    typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  return Number.isInteger(number) && number >= 0 ? number : null;
}

function positiveMoney(value: unknown): number | null {
  const number = typeof value === "number" ? value : Number.NaN;
  return Number.isFinite(number) && number > 0 ? number : null;
}

const adultPhrase = (adults: number) => `${adults} ${adults === 1 ? "adult" : "adults"}`;

const childPhrase = (children: number) =>
  children === 0 ? "no children" : `${children} ${children === 1 ? "child" : "children"}`;

const INSURANCE_LABELS: Record<string, string> = {
  car: "Car cover",
  building: "Building cover",
  contents: "Contents cover",
  life: "Life cover",
  phone: "Phone insurance",
};

/** The household shape both medical fingerprints share. */
function householdShape(
  inputs: Record<string, unknown>,
): { adults: number; children: number } | null {
  const children = whole(inputs.children);
  if (children === null || children > 10) return null;
  const adults = whole(inputs.adults) ?? 1;
  if (adults < 1 || adults > 6) return null;
  return { adults, children };
}

function medicalFingerprint(
  inputs: Record<string, unknown>,
  yearly: boolean,
): CheckFingerprint | null {
  const shape = householdShape(inputs);
  if (!shape) return null;
  const detail = `${adultPhrase(shape.adults)} · ${childPhrase(shape.children)}`;
  return {
    key: yearly
      ? `medical-year:${shape.adults}:${shape.children}`
      : `medical:${shape.adults}:${shape.children}`,
    category: "medical",
    label: yearly ? "Medical aid for a year" : "Medical aid",
    detail,
    fillText: yearly
      ? `Price medical aid over twelve months for ${adultPhrase(shape.adults)} and ${childPhrase(shape.children)}.`
      : `Compare medical aid for ${adultPhrase(shape.adults)} and ${childPhrase(shape.children)}.`,
  };
}

function householdFingerprint(inputs: Record<string, unknown>): CheckFingerprint | null {
  const shape = householdShape(inputs);
  if (!shape) return null;
  const withInsurance = isRecord(inputs.insurance);
  const withLoan = isRecord(inputs.loan);
  const parts = ["Medical aid"];
  if (withInsurance) parts.push("insurance");
  if (withLoan) parts.push("loan");
  return {
    key: `household:${shape.adults}:${shape.children}:${withInsurance ? 1 : 0}:${withLoan ? 1 : 0}`,
    category: "household",
    label: "Household total",
    detail: `${adultPhrase(shape.adults)} · ${childPhrase(shape.children)} · ${parts.join(" + ")}`,
    fillText: `Work out the household monthly total for ${adultPhrase(shape.adults)} and ${childPhrase(shape.children)}.`,
  };
}

function insuranceFingerprint(inputs: Record<string, unknown>): CheckFingerprint | null {
  const product = typeof inputs.product === "string" ? inputs.product : null;
  if (!product || !(INSURANCE_PRODUCTS as readonly string[]).includes(product)) return null;
  const sum = positiveMoney(inputs.sumInsuredZar);
  if (sum === null) return null;
  const label = INSURANCE_LABELS[product] ?? "Insurance";
  return {
    key: `insurance:${product}:${sum}`,
    category: "insurance",
    label,
    detail: `${formatZar(sum)} cover`,
    fillText: `Compare ${label.toLowerCase()} for ${formatZar(sum)} of cover.`,
  };
}

function loanFingerprint(
  inputs: Record<string, unknown>,
  kind: "personal-loan" | "home-loan",
): CheckFingerprint | null {
  const principal = positiveMoney(inputs.principalZar);
  const term = whole(inputs.termMonths);
  if (principal === null || term === null || term < 1) return null;
  const label = kind === "home-loan" ? "Home loan" : "Personal loan";
  return {
    key: `credit:${kind}:${principal}:${term}`,
    category: "credit",
    label,
    detail: `${formatZar(principal)} · ${term} months`,
    fillText:
      kind === "home-loan"
        ? `Calculate home loan options for ${formatZar(principal)} over ${term} months.`
        : `Compare a personal loan of ${formatZar(principal)} over ${term} months.`,
  };
}

function cardLimitFingerprint(inputs: Record<string, unknown>): CheckFingerprint | null {
  const limit = positiveMoney(inputs.desiredLimitZar);
  if (limit === null) return null;
  return {
    key: `credit:credit-card:${limit}`,
    category: "credit",
    label: "Credit card",
    detail: `${formatZar(limit)} limit`,
    fillText: `Find credit cards that can offer a ${formatZar(limit)} credit limit.`,
  };
}

function cardPayoffFingerprint(inputs: Record<string, unknown>): CheckFingerprint | null {
  const balance = positiveMoney(inputs.balanceZar);
  const payment = positiveMoney(inputs.monthlyPaymentZar);
  if (balance === null || payment === null) return null;
  return {
    key: `credit:card-balance:${balance}:${payment}`,
    category: "credit",
    label: "Credit card balance",
    detail: `${formatZar(balance)} · ${formatZar(payment)} a month`,
    fillText: `Price settling a credit card balance of ${formatZar(balance)} at ${formatZar(payment)} a month.`,
  };
}

type FingerprintBuilder = (inputs: Record<string, unknown>) => CheckFingerprint | null;

/**
 * One fingerprint per turn, from the first priced tool that yields one.
 * A household total names the whole ask, so it wins over the single-category
 * searches; the rest follow the order the desk itself compares them in.
 */
const BUILDERS: readonly [string, FingerprintBuilder][] = [
  ["planHousehold", householdFingerprint],
  ["searchMedicalPlans", (inputs) => medicalFingerprint(inputs, false)],
  ["planMedicalYear", (inputs) => medicalFingerprint(inputs, true)],
  ["searchInsuranceQuotes", insuranceFingerprint],
  ["calculateCreditOptions", (inputs) => loanFingerprint(inputs, "personal-loan")],
  ["searchCreditCards", cardLimitFingerprint],
  ["calculateCreditCardOptions", cardPayoffFingerprint],
  ["calculateHomeLoanOptions", (inputs) => loanFingerprint(inputs, "home-loan")],
];

export function fingerprintForToolCalls(calls: readonly ToolCallInputs[]): CheckFingerprint | null {
  for (const [tool, build] of BUILDERS) {
    const call = calls.find((candidate) => candidate.tool === tool);
    if (!call) continue;
    const fingerprint = build(call.inputs);
    if (fingerprint) return fingerprint;
  }
  return null;
}

/**
 * Counts one priced turn against its fingerprint. The same turn id never
 * counts twice, so a resumed stream or a remounted reply cannot invent a
 * habit the reader does not have. Returns the same state when nothing moved.
 */
export function recordRepeatTurn(
  state: SavedChecksState,
  fingerprint: CheckFingerprint,
  turnId: string,
  now: number,
): SavedChecksState {
  const existing = state.records[fingerprint.key];
  if (existing?.countedTurnIds.includes(turnId)) return state;
  const record: RepeatRecord = {
    key: fingerprint.key,
    category: fingerprint.category,
    label: fingerprint.label,
    detail: fingerprint.detail,
    fillText: fingerprint.fillText,
    count: (existing?.count ?? 0) + 1,
    lastSeenAt: now,
    countedTurnIds: [...(existing?.countedTurnIds ?? []), turnId].slice(-MAX_COUNTED_TURNS),
    dismissedAt: existing?.dismissedAt ?? null,
  };
  return { ...state, records: { ...state.records, [fingerprint.key]: record } };
}

/** Whether the offer may show for this fingerprint right now. */
export function offerForRecord(
  state: SavedChecksState,
  key: string,
  now: number,
): RepeatRecord | null {
  const record = state.records[key];
  if (!record || record.count < REPEAT_CHECK_THRESHOLD) return null;
  if (state.checks.some((check) => check.key === key)) return null;
  if (record.dismissedAt !== null && now - record.dismissedAt <= REPEAT_CHECK_SNOOZE_MS)
    return null;
  return record;
}

export function isSavedCheck(state: SavedChecksState, key: string): boolean {
  return state.checks.some((check) => check.key === key);
}

/** "Not now": the offer goes quiet for this shape, without touching kept checks. */
export function dismissRepeatCheck(
  state: SavedChecksState,
  key: string,
  now: number,
): SavedChecksState {
  const record = state.records[key];
  if (!record || record.dismissedAt === now) return state;
  return {
    ...state,
    records: { ...state.records, [key]: { ...record, dismissedAt: now, lastSeenAt: now } },
  };
}

/** Keeps the check, newest first, one per fingerprint, at most the cap. */
export function saveRepeatCheck(
  state: SavedChecksState,
  key: string,
  now: number,
): SavedChecksState {
  const record = state.records[key];
  if (!record) return state;
  const check: SavedCheck = {
    key: record.key,
    category: record.category,
    label: record.label,
    detail: record.detail,
    fillText: record.fillText,
    savedAt: now,
  };
  const rest = state.checks.filter((item) => item.key !== key);
  return {
    ...state,
    checks: [check, ...rest].slice(0, MAX_SAVED_CHECKS),
    records: {
      ...state.records,
      [key]: { ...record, dismissedAt: null, lastSeenAt: now },
    },
  };
}

/**
 * Undo on a kept check: the check goes, and the record is snoozed with it, so
 * undoing never turns straight back into the offer it just removed.
 */
export function removeSavedCheck(
  state: SavedChecksState,
  key: string,
  now: number,
): SavedChecksState {
  const record = state.records[key];
  return {
    ...state,
    checks: state.checks.filter((item) => item.key !== key),
    records: record
      ? { ...state.records, [key]: { ...record, dismissedAt: now, lastSeenAt: now } }
      : state.records,
  };
}

/** Reopening a saved check from the composer ends the placeholder teaching. */
export function markSavedCheckInvoked(state: SavedChecksState): SavedChecksState {
  if (state.invoked) return state;
  return { ...state, invoked: true };
}

/**
 * Forgets every count and kept check on this device. The menu's Clear all is
 * the erasure path for this shape data, so it wipes rather than snoozes: a
 * shape compared again afterwards starts counting from one.
 */
export function clearAllSavedChecks(): SavedChecksState {
  return emptySavedChecksState();
}

const AGE_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * When a check was kept, in words a menu row can carry: today and yesterday
 * in relative words, anything older as its UTC date ("12 Mar 2026"), so the
 * label never drifts with the reader's timezone. A future stamp (clock skew)
 * reads as today rather than a negative age.
 */
export function savedCheckAgeLabel(savedAt: number, now: number): string {
  const days = Math.floor((now - savedAt) / 86_400_000);
  if (!Number.isFinite(days) || days <= 0) return "saved today";
  if (days === 1) return "saved yesterday";
  if (days < 30) return `saved ${days} days ago`;
  const when = new Date(savedAt);
  return `saved ${when.getUTCDate()} ${AGE_MONTHS[when.getUTCMonth()]} ${when.getUTCFullYear()}`;
}

/** The slice of Web Storage this module needs, so a check can pass a plain object. */
export interface SavedChecksStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** One device-wide list, so a kept check survives a closed tab. */
export const SAVED_CHECKS_KEY = "truequote.checks";

export function savedChecksStorageKey(): string {
  return SAVED_CHECKS_KEY;
}

function repeatRecordOf(value: unknown): RepeatRecord | null {
  if (!isRecord(value)) return null;
  const { key, category, label, detail, fillText, count, lastSeenAt } = value;
  if (typeof key !== "string" || !key) return null;
  if (!isCategory(category)) return null;
  if (typeof label !== "string" || !label) return null;
  if (typeof detail !== "string" || !detail) return null;
  if (typeof fillText !== "string" || !fillText) return null;
  if (typeof count !== "number" || !Number.isInteger(count) || count < 1) return null;
  if (typeof lastSeenAt !== "number" || !Number.isFinite(lastSeenAt) || lastSeenAt <= 0)
    return null;
  const countedTurnIds = Array.isArray(value.countedTurnIds)
    ? value.countedTurnIds.filter(
        (item): item is string => typeof item === "string" && item.length > 0,
      )
    : [];
  const dismissedAt =
    typeof value.dismissedAt === "number" &&
    Number.isFinite(value.dismissedAt) &&
    value.dismissedAt > 0
      ? value.dismissedAt
      : null;
  return {
    key,
    category,
    label,
    detail,
    fillText,
    count,
    lastSeenAt,
    countedTurnIds: countedTurnIds.slice(-MAX_COUNTED_TURNS),
    dismissedAt,
  };
}

function savedCheckOf(value: unknown): SavedCheck | null {
  if (!isRecord(value)) return null;
  const { key, category, label, detail, fillText, savedAt } = value;
  if (typeof key !== "string" || !key) return null;
  if (!isCategory(category)) return null;
  if (typeof label !== "string" || !label) return null;
  if (typeof detail !== "string" || !detail) return null;
  if (typeof fillText !== "string" || !fillText) return null;
  if (typeof savedAt !== "number" || !Number.isFinite(savedAt) || savedAt <= 0) return null;
  return { key, category, label, detail, fillText, savedAt };
}

/**
 * Reads the device list defensively: malformed rows and rows past their
 * retention window are dropped rather than rendered blank or kept forever.
 * Never throws.
 */
export function readSavedChecksState(
  storage: SavedChecksStorage,
  now: number = Date.now(),
): SavedChecksState {
  try {
    const raw = storage.getItem(savedChecksStorageKey());
    if (!raw) return emptySavedChecksState();
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return emptySavedChecksState();

    const records: Record<string, RepeatRecord> = {};
    if (isRecord(parsed.records)) {
      for (const record of Object.values(parsed.records)) {
        const parsedRecord = repeatRecordOf(record);
        if (!parsedRecord || now - parsedRecord.lastSeenAt > SAVED_CHECK_TTL_MS) continue;
        records[parsedRecord.key] = parsedRecord;
      }
    }

    const checks: SavedCheck[] = [];
    const seen = new Set<string>();
    if (Array.isArray(parsed.checks)) {
      const kept = parsed.checks
        .map(savedCheckOf)
        .filter(
          (check): check is SavedCheck =>
            check !== null && now - check.savedAt <= SAVED_CHECK_TTL_MS,
        )
        .sort((a, b) => b.savedAt - a.savedAt);
      for (const check of kept) {
        if (seen.has(check.key)) continue;
        seen.add(check.key);
        checks.push(check);
        if (checks.length === MAX_SAVED_CHECKS) break;
      }
    }

    return { records, checks, invoked: parsed.invoked === true };
  } catch {
    return emptySavedChecksState();
  }
}

/**
 * Writes the device list, or removes the key when nothing is kept any more.
 * Returns false when the device refuses storage; the caller keeps the state
 * in memory either way.
 */
export function writeSavedChecksState(
  storage: SavedChecksStorage,
  state: SavedChecksState,
): boolean {
  try {
    const empty =
      Object.keys(state.records).length === 0 && state.checks.length === 0 && !state.invoked;
    if (empty) storage.removeItem(savedChecksStorageKey());
    else storage.setItem(savedChecksStorageKey(), JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
