/**
 * The compare shelf: quotes the reader keeps to weigh side by side.
 *
 * The list is plain data, so every rule here is a pure function and the storage
 * adapter is the only browser-shaped part. A quote is identified by its category
 * and rate-table product id, so saving the same offer twice moves it to the front
 * instead of duplicating the row.
 */

export type SavedQuoteCategory = "medical" | "insurance" | "credit";

/** Where the figure came from, so the shelf can propose it again with fresh evidence. */
export type SavedQuoteEvidence =
  | { kind: "turn"; turnId: string }
  | {
      kind: "live";
      category: SavedQuoteCategory;
      liveKind?: "personal-loan" | "credit-card" | "credit-card-limit" | "home-loan";
      inputs: Record<string, unknown>;
    };

/** The snapshot kept on the shelf: exactly what the card showed, plus when and from where. */
export interface SavedQuote {
  productId: string;
  category: SavedQuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  finePrintCatch?: string;
  riskLabel?: string;
  riskZar?: number;
  /** The rate-row version and effective date the quote was saved against. */
  rateCardVersion?: string;
  effectiveFrom?: string;
  decisionId?: string;
  evidence?: SavedQuoteEvidence;
  savedAt: number;
}

/** Six rows still compare at a glance on a phone; more becomes a second comparison. */
export const MAX_SAVED_QUOTES = 6;

const CATEGORIES: readonly SavedQuoteCategory[] = ["medical", "insurance", "credit"];

const isCategory = (value: unknown): value is SavedQuoteCategory =>
  typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** One row per offer: the same product in another category is a different row. */
export function savedQuoteKey(quote: Pick<SavedQuote, "category" | "productId">): string {
  return `${quote.category}:${quote.productId}`;
}

/** Newest first, one row per offer, at most `max` rows. */
export function addSavedQuote(
  list: readonly SavedQuote[],
  quote: SavedQuote,
  max: number = MAX_SAVED_QUOTES,
): SavedQuote[] {
  const key = savedQuoteKey(quote);
  const rest = list.filter((item) => savedQuoteKey(item) !== key);
  return [quote, ...rest].slice(0, Math.max(1, max));
}

export function removeSavedQuote(list: readonly SavedQuote[], key: string): SavedQuote[] {
  return list.filter((item) => savedQuoteKey(item) !== key);
}

export interface SavedGroup {
  groupKey: string;
  category: SavedQuoteCategory;
  /** Cheapest monthly first; equal prices keep the newer save first. */
  quotes: SavedQuote[];
  cheapest: SavedQuote;
  dearest: SavedQuote;
  /** Monthly difference between dearest and cheapest; zero for a single quote. */
  spreadZar: number;
}

// Legacy snapshots retain their original storage keys. Recover the family from
// known rate-row suffixes. Local snapshots encode kind and comparison basis.
function comparisonBasis(q: SavedQuote) {
  const [prefix, kind, basis] = q.productId.split(".");
  if (prefix === "check" && kind && basis) return [kind, basis].join(":");
  const family =
    q.category === "insurance"
      ? q.productId.match(/-(car|home|contents|life|phone)$/)?.[1]
      : q.category === "credit"
        ? q.productId.match(/-(credit-card|home-loan|personal-loan)$/)?.[1]
        : undefined;
  const live = q.evidence?.kind === "live" ? q.evidence : undefined;
  const inputs = live?.inputs;
  const basisKeys = [
    "principalZar",
    "termMonths",
    "sumInsuredZar",
    "ageYears",
    "balanceZar",
    "limitZar",
    "purchasePriceZar",
    "depositZar",
  ];
  return [family, live?.liveKind, ...basisKeys.map((key) => inputs?.[key])].join(":");
}
export function groupSavedQuotes(list: readonly SavedQuote[]): SavedGroup[] {
  const groups = new Map<string, SavedQuote[]>();
  for (const category of CATEGORIES) {
    for (const quote of list) {
      if (quote.category !== category) continue;
      const key = category + ":" + comparisonBasis(quote);
      const bucket = groups.get(key);
      if (bucket) bucket.push(quote);
      else groups.set(key, [quote]);
    }
  }
  return [...groups].map(([groupKey, items]) => {
    const category = items[0].category;
    const quotes = [...items].sort((a, b) => a.monthlyZar - b.monthlyZar || b.savedAt - a.savedAt);
    const cheapest = quotes[0];
    const dearest = quotes[quotes.length - 1];
    return {
      category,
      groupKey,
      quotes,
      cheapest,
      dearest,
      spreadZar: dearest.monthlyZar - cheapest.monthlyZar,
    };
  });
}

/** The slice of Web Storage this module needs, so a check can pass a plain object. */
export interface SavedQuoteStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** One device-wide shelf, so a kept quote survives a closed tab. */
export const SAVED_QUOTES_KEY = "truequote.saved";

/** Kept quotes expire, so stored evidence (and any live inputs) does not sit forever. */
export const SAVED_QUOTE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function savedQuotesStorageKey(): string {
  return SAVED_QUOTES_KEY;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** When a quote was kept, as a UTC date ("15 Dec 2026"), never a timezone guess. */
export function savedDateLabel(savedAt: number): string {
  const when = new Date(savedAt);
  if (!Number.isFinite(when.getTime())) return "";
  return `${when.getUTCDate()} ${MONTHS[when.getUTCMonth()]} ${when.getUTCFullYear()}`;
}

function evidenceOf(value: unknown): SavedQuoteEvidence | undefined {
  if (!isRecord(value)) return undefined;
  if (value.kind === "turn" && typeof value.turnId === "string" && value.turnId) {
    return { kind: "turn", turnId: value.turnId };
  }
  if (value.kind === "live" && isCategory(value.category) && isRecord(value.inputs)) {
    const liveKind =
      value.liveKind === "credit-card" ||
      value.liveKind === "credit-card-limit" ||
      value.liveKind === "home-loan"
        ? value.liveKind
        : undefined;
    return {
      kind: "live",
      category: value.category,
      ...(liveKind ? { liveKind } : {}),
      inputs: value.inputs,
    };
  }
  return undefined;
}

/**
 * Reads one stored row defensively: a row missing a figure or a name is not a
 * quote any more, so it is dropped rather than rendered with a blank.
 */
function quoteOf(value: unknown): SavedQuote | null {
  if (!isRecord(value)) return null;
  const { productId, category, provider, name, monthlyZar } = value;
  if (typeof productId !== "string" || !productId) return null;
  if (!isCategory(category)) return null;
  if (typeof provider !== "string" || !provider) return null;
  if (typeof name !== "string" || !name) return null;
  if (typeof monthlyZar !== "number" || !Number.isFinite(monthlyZar) || monthlyZar < 0) return null;

  if (
    productId.startsWith("check.") &&
    String(Math.round(monthlyZar * 100)) !== productId.split(".").at(-1)
  )
    return null;
  const quote: SavedQuote = {
    productId,
    category,
    provider,
    name,
    monthlyZar,
    savedAt:
      typeof value.savedAt === "number" && Number.isFinite(value.savedAt) ? value.savedAt : 0,
  };
  if (typeof value.finePrintCatch === "string" && value.finePrintCatch) {
    quote.finePrintCatch = value.finePrintCatch;
  }
  if (typeof value.riskLabel === "string" && value.riskLabel) quote.riskLabel = value.riskLabel;
  if (typeof value.riskZar === "number" && Number.isFinite(value.riskZar)) {
    quote.riskZar = value.riskZar;
  }
  if (typeof value.rateCardVersion === "string" && value.rateCardVersion) {
    quote.rateCardVersion = value.rateCardVersion;
  }
  if (typeof value.effectiveFrom === "string" && value.effectiveFrom) {
    quote.effectiveFrom = value.effectiveFrom;
  }
  // decisionId is deliberately not read back: it is a bearer credential for the confirm
  // call, and a shelf that survives tab close must not carry credentials at rest. A saved
  // quote re-proposes fresh evidence when reopened; it never confirms from the shelf.
  const evidence = evidenceOf(value.evidence);
  if (evidence) quote.evidence = evidence;
  return quote;
}

/**
 * Reads the shelf, dropping anything malformed, duplicated or past its retention
 * window. Never throws.
 */
export function readSavedQuotes(
  storage: SavedQuoteStorage,
  now: number = Date.now(),
): SavedQuote[] {
  try {
    return parseSavedQuotes(storage.getItem(savedQuotesStorageKey()), now);
  } catch {
    return [];
  }
}

function parseSavedQuotes(raw: string | null, now: number): SavedQuote[] {
  try {
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const seen = new Set<string>();
    const quotes: SavedQuote[] = [];
    for (const item of parsed) {
      const quote = quoteOf(item);
      if (!quote) continue;
      // A row with no timestamp cannot prove it is inside the retention window, so it is
      // dropped with the expired ones rather than kept forever.
      if (quote.savedAt <= 0 || now - quote.savedAt > SAVED_QUOTE_TTL_MS) continue;
      const key = savedQuoteKey(quote);
      if (seen.has(key)) continue;
      seen.add(key);
      quotes.push(quote);
      if (quotes.length === MAX_SAVED_QUOTES) break;
    }
    return quotes;
  } catch {
    return [];
  }
}

/** Apply one edit to the latest device shelf inside the caller's exclusive lock.
 * A failed read must never be mistaken for an empty shelf during a write. */
export function updateSavedQuotes(
  storage: SavedQuoteStorage,
  edit: (latest: SavedQuote[]) => SavedQuote[],
  now: number = Date.now(),
): SavedQuote[] | null {
  const latest = parseSavedQuotes(storage.getItem(savedQuotesStorageKey()), now);
  const next = edit(latest);
  return writeSavedQuotes(storage, next) ? next : null;
}

/**
 * Writes the shelf, or removes the key when it is empty. Returns false when the
 * device refuses storage; the caller keeps the list in memory either way.
 */
export function writeSavedQuotes(storage: SavedQuoteStorage, list: readonly SavedQuote[]): boolean {
  try {
    if (list.length === 0) storage.removeItem(savedQuotesStorageKey());
    else {
      // Strip the decision credential before it reaches device storage (see quoteOf).
      const persistable = list.slice(0, MAX_SAVED_QUOTES).map((quote) => {
        const copy: SavedQuote = { ...quote };
        delete copy.decisionId;
        return copy;
      });
      storage.setItem(savedQuotesStorageKey(), JSON.stringify(persistable));
    }
    return true;
  } catch {
    return false;
  }
}

/** Wipes every saved quote from device storage. */
export function clearAllSavedQuotes(): boolean {
  try {
    window.localStorage.removeItem(savedQuotesStorageKey());
    return true;
  } catch {
    return false;
  }
}

/** One-time migration: strips the bearer decisionId credential from any
 * saved quotes already at rest in device storage, so nothing that could
 * confirm a decision persists beyond this tab. */
export function migrateSavedQuotesAwayFromCredentials(): boolean {
  try {
    const raw = window.localStorage.getItem(savedQuotesStorageKey());
    if (!raw) return true;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return true;
    const dirty = parsed.some((item) => isRecord(item) && "decisionId" in item);
    if (!dirty) return true;
    const cleaned = parsed.map((item: unknown) => {
      if (!isRecord(item)) return item;
      const { decisionId: _removed, ...rest } = item;
      return rest;
    });
    window.localStorage.setItem(savedQuotesStorageKey(), JSON.stringify(cleaned));
    return true;
  } catch {
    return false;
  }
}
