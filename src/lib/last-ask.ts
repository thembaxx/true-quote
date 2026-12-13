/**
 * The last comparison ask, remembered on this device so a returning reader
 * can re-run it without retyping (plans: flexibility-tradeoffs P4). The
 * entry surface fills the composer with it — never sends it — so carried
 * details stay visible and editable before anything prices.
 *
 * Device-wide local storage, like saved quotes: a renewal check weeks
 * later is the encounter this exists for, and a session store would not
 * survive it. The data-usage page names it.
 */
export const LAST_ASK_STORAGE_KEY = "truequote.lastAsk";

/** A prompt longer than this is not a comparison ask worth carrying. */
export const MAX_LAST_ASK_LENGTH = 500;

export interface LastAskStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function parseLastAsk(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_LAST_ASK_LENGTH) return null;
  return trimmed;
}

export function readLastAsk(storage: LastAskStorage): string | null {
  try {
    return parseLastAsk(storage.getItem(LAST_ASK_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function writeLastAsk(storage: LastAskStorage, ask: string): boolean {
  const parsed = parseLastAsk(ask);
  if (parsed === null) return false;
  try {
    storage.setItem(LAST_ASK_STORAGE_KEY, parsed);
    return true;
  } catch {
    return false;
  }
}
