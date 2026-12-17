import { closeStore, store } from "@/lib/db";

/**
 * Model spend guardrail (brainstorm improvement 8).
 *
 * Per-minute rate limiters cap bursts, but nothing capped the day or the
 * month: a busy day of model turns could run up spend with no ceiling. This
 * guard counts provider-backed turns in the existing SQLite store before any
 * model call. Gate and deterministic turns never touch it, so when the cap
 * is reached the desk still prices complete intents locally and returns a
 * clear, honest message for asks that genuinely need the model.
 *
 * Configured through env (read per request, never NEXT_PUBLIC_):
 *   MODEL_TURNS_PER_DAY    cap for UTC day, 0 or unset disables this window
 *   MODEL_TURNS_PER_MONTH  cap for UTC calendar month, 0 or unset disables this window
 *
 * Counters use a small `model_spend` table in the existing SQLite store, so
 * they survive a restart without a schema migration tool.
 */

export interface SpendLimits {
  perDay: number;
  perMonth: number;
}

export interface SpendState {
  month: string;
  day: string;
  monthUsed: number;
  dayUsed: number;
}

const TABLE = `
  CREATE TABLE IF NOT EXISTS model_spend (
    scope TEXT PRIMARY KEY,
    used INTEGER NOT NULL
  );
`;
const MAX_TRACKED_KEYS = 400;

function parseLimit(raw: string | undefined): number {
  if (!raw) return 0;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
}

/** Reads the spend limits from env; zero disables that window. */
export function parseSpendLimits(env: NodeJS.ProcessEnv = process.env): SpendLimits {
  return {
    perDay: parseLimit(env.MODEL_TURNS_PER_DAY),
    perMonth: parseLimit(env.MODEL_TURNS_PER_MONTH),
  };
}

/** UTC keys keep the window the same in every deployment region. */
export function spendKeys(now: Date = new Date()): { day: string; month: string } {
  return {
    day: now.toISOString().slice(0, 10),
    month: now.toISOString().slice(0, 7),
  };
}

const memory = new Map<string, number>();
let tablesReady = false;

function ready() {
  if (tablesReady) return;
  store().exec(TABLE);
  tablesReady = true;
}

function readUsed(key: string): number {
  ready();
  const row = store().prepare("SELECT used FROM model_spend WHERE scope = ?").get(key) as
    | { used: number }
    | undefined;
  if (row) {
    memory.set(key, row.used);
    return row.used;
  }
  return memory.get(key) ?? 0;
}

function writeUsed(key: string, used: number): void {
  ready();
  memory.set(key, used);
  store()
    .prepare(
      "INSERT INTO model_spend (scope, used) VALUES (?, ?) ON CONFLICT(scope) DO UPDATE SET used = excluded.used",
    )
    .run(key, used);
  // Keep the tiny table bounded: a few hundred day/month keys is years of history.
  if (memory.size > MAX_TRACKED_KEYS) {
    const oldest = [...memory.keys()].slice(0, Math.floor(MAX_TRACKED_KEYS / 2));
    for (const stale of oldest) {
      memory.delete(stale);
      store().prepare("DELETE FROM model_spend WHERE scope = ?").run(stale);
    }
  }
}

export interface SpendSnapshot {
  dayUsed: number;
  monthUsed: number;
  dayLimit: number;
  monthLimit: number;
  /** True when either configured window is at or over its cap. */
  blocked: boolean;
  /** "day" or "month" names the window that blocked; null when allowed. */
  window: "day" | "month" | null;
}

export function readSpend(
  limits: SpendLimits = parseSpendLimits(),
  now: Date = new Date(),
): SpendSnapshot {
  const keys = spendKeys(now);
  const dayUsed = readUsed(`day:${keys.day}`);
  const monthUsed = readUsed(`month:${keys.month}`);
  const dayBlocked = limits.perDay > 0 && dayUsed >= limits.perDay;
  const monthBlocked = limits.perMonth > 0 && monthUsed >= limits.perMonth;
  const window = monthBlocked ? "month" : dayBlocked ? "day" : null;
  return {
    dayUsed,
    monthUsed,
    dayLimit: limits.perDay,
    monthLimit: limits.perMonth,
    blocked: window !== null,
    window,
  };
}

/**
 * Reserve one model turn before the provider is called. Returns false when
 * the cap is already reached; callers must not call the model then. Counting
 * happens before the call so a crash or timeout cannot hide an attempt.
 */
export function tryReserveModelTurn(
  limits: SpendLimits = parseSpendLimits(),
  now: Date = new Date(),
): boolean {
  // A zero limit disables that window, so "0 >= 0" must never block.
  const monthBlocked = limits.perMonth > 0 && readUsed(monthKey(now)) >= limits.perMonth;
  const dayBlocked = limits.perDay > 0 && readUsed(dayKey(now)) >= limits.perDay;
  if (monthBlocked || dayBlocked) return false;
  const keys = spendKeys(now);
  writeUsed(`day:${keys.day}`, readUsed(`day:${keys.day}`) + 1);
  writeUsed(`month:${keys.month}`, readUsed(`month:${keys.month}`) + 1);
  return true;
}

function dayKey(now: Date): string {
  return `day:${spendKeys(now).day}`;
}

function monthKey(now: Date): string {
  return `month:${spendKeys(now).month}`;
}

/** Test and ops helper: forget cached counts and close the SQLite handle. */
export function resetSpendGuardForTests(): void {
  memory.clear();
  tablesReady = false;
  try {
    closeStore();
  } catch {
    // already closed
  }
}
