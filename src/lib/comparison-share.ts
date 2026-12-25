/**
 * A stateless, read-only comparison snapshot carried in the URL fragment.
 *
 * The sender's saved quotes live on their device, so a link that carries only
 * a chat id cannot show a partner the figures. This encodes the same
 * catch-first summary the PDF and share text use, in the hash (never sent to
 * the server): provider, plan name, monthly figure, catch and rate-table line.
 * No account, no chat history, no household details, no contact details.
 */
import type { SavedQuote, SavedQuoteCategory } from "./saved-quotes";
import { formatRateDate } from "./rate-facts";

export interface SharedComparisonQuote {
  productId: string;
  category: SavedQuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  finePrintCatch?: string;
  rateCardVersion?: string;
  effectiveFrom?: string;
}

const CATEGORIES: readonly SavedQuoteCategory[] = ["medical", "insurance", "credit"];
const MAX_QUOTES = 6;
const MAX_TOKEN = 24_000;

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function cleanString(value: unknown, max: number): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim();
  return text ? text.slice(0, max) : undefined;
}

/** Keep only the share-safe fields of each saved quote. */
export function comparisonSnapshotQuotes(quotes: readonly SavedQuote[]): SharedComparisonQuote[] {
  return quotes.slice(0, MAX_QUOTES).flatMap((quote) => {
    if (
      !quote ||
      typeof quote.productId !== "string" ||
      !/^[A-Za-z0-9._-]{1,80}$/.test(quote.productId) ||
      !CATEGORIES.includes(quote.category) ||
      typeof quote.provider !== "string" ||
      typeof quote.name !== "string" ||
      !Number.isFinite(quote.monthlyZar) ||
      quote.monthlyZar < 0 ||
      quote.monthlyZar > 1_000_000_000
    ) {
      return [];
    }
    const provider = clip(quote.provider, 160);
    const name = clip(quote.name, 160);
    if (!provider || !name) return [];
    const catchText = cleanString(quote.finePrintCatch, 900);
    const rateCardVersion = cleanString(quote.rateCardVersion, 200);
    const effectiveFrom = cleanString(quote.effectiveFrom, 20);
    return [
      {
        productId: quote.productId,
        category: quote.category,
        provider,
        name,
        monthlyZar: quote.monthlyZar,
        ...(catchText ? { finePrintCatch: catchText } : {}),
        ...(rateCardVersion ? { rateCardVersion } : {}),
        ...(effectiveFrom ? { effectiveFrom } : {}),
      },
    ];
  });
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/** Encode the share-safe snapshot as a URL-safe string. */
export function encodeComparisonSnapshot(quotes: readonly SavedQuote[]): string {
  const rows = comparisonSnapshotQuotes(quotes);
  if (rows.length === 0) return "";
  const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, quotes: rows }));
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Decode and re-validate a snapshot token from a share link; invalid tokens return []. */
export function decodeComparisonSnapshot(
  token: string | null | undefined,
): SharedComparisonQuote[] {
  if (!token || token.length > MAX_TOKEN || !/^[A-Za-z0-9_-]+$/.test(token)) return [];
  let json: string;
  try {
    const padded = token.replace(/-/g, "+").replace(/_/g, "/");
    const withPadding = padded + "=".repeat((4 - (padded.length % 4)) % 4);
    json = new TextDecoder().decode(base64ToBytes(withPadding));
  } catch {
    return [];
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return [];
  }
  if (!parsed || typeof parsed !== "object") return [];
  const rows = (parsed as { quotes?: unknown }).quotes;
  if (!Array.isArray(rows)) return [];
  const out: SharedComparisonQuote[] = [];
  for (const row of rows.slice(0, MAX_QUOTES)) {
    if (!row || typeof row !== "object") continue;
    const record = row as Record<string, unknown>;
    const productId = cleanString(record.productId, 80);
    const category = record.category;
    const provider = cleanString(record.provider, 160);
    const name = cleanString(record.name, 160);
    const monthlyZar = record.monthlyZar;
    if (
      !productId ||
      !/^[A-Za-z0-9._-]+$/.test(productId) ||
      typeof category !== "string" ||
      !CATEGORIES.includes(category as SavedQuoteCategory) ||
      !provider ||
      !name ||
      typeof monthlyZar !== "number" ||
      !Number.isFinite(monthlyZar) ||
      monthlyZar < 0 ||
      monthlyZar > 1_000_000_000
    ) {
      continue;
    }
    const finePrintCatch = cleanString(record.finePrintCatch, 900);
    const rateCardVersion = cleanString(record.rateCardVersion, 200);
    const effectiveFrom = cleanString(record.effectiveFrom, 20);
    out.push({
      productId,
      category: category as SavedQuoteCategory,
      provider,
      name,
      monthlyZar,
      ...(finePrintCatch ? { finePrintCatch } : {}),
      ...(rateCardVersion ? { rateCardVersion } : {}),
      ...(effectiveFrom ? { effectiveFrom } : {}),
    });
  }
  return out;
}

/**
 * Absolute or relative partner link carrying the read-only snapshot in the
 * fragment. The chat id stays out of the snapshot itself.
 */
export function comparisonSharePath(
  quotes: readonly SavedQuote[],
  options: { chatId?: string; role?: "read-only" | "advisor" } = {},
): string {
  const token = encodeComparisonSnapshot(quotes);
  if (!token) return "";
  const params = new URLSearchParams();
  if (options.chatId && /^[A-Za-z0-9_-]{1,64}$/.test(options.chatId)) {
    params.set("id", options.chatId);
  }
  params.set("role", options.role ?? "read-only");
  return `/partner?${params.toString()}#compare=${token}`;
}

export function decodeComparisonHash(hash: string): SharedComparisonQuote[] {
  const prefix = "compare=";
  if (!hash.startsWith(prefix)) return [];
  return decodeComparisonSnapshot(hash.slice(prefix.length));
}

/** The catch-first basis line for one shared row. */
export function sharedComparisonBasis(quote: SharedComparisonQuote): string {
  if (quote.rateCardVersion && quote.effectiveFrom) {
    return `Rate table: ${quote.rateCardVersion}, effective ${formatRateDate(quote.effectiveFrom)}.`;
  }
  if (quote.rateCardVersion) return `Rate table: ${quote.rateCardVersion}.`;
  return "Shared snapshot from the sender's saved comparison. Check current terms with the provider.";
}
