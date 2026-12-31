import type { DatabaseSync } from "node:sqlite";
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
 * Counters live in the `model_spend` table in SQLite. Every reservation runs
 * inside `BEGIN IMMEDIATE`, so concurrent requests and separate processes
 * sharing one database see each other's counts and cannot both slip under a
 * cap that has one slot left.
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

function used(db: DatabaseSync, scope: string): number {
  const row = db.prepare("SELECT used FROM model_spend WHERE scope = ?").get(scope) as
    | { used: number }
    | undefined;
  return row?.used ?? 0;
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
  const db = store();
  const keys = spendKeys(now);
  const dayUsed = used(db, `day:${keys.day}`);
  const monthUsed = used(db, `month:${keys.month}`);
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
 * happens before the call so a crash or timeout cannot hide an attempt. The
 * read-check-increment is one write transaction, so two concurrent requests
 * cannot both take the last slot.
 */
export function tryReserveModelTurn(
  limits: SpendLimits = parseSpendLimits(),
  now: Date = new Date(),
): boolean {
  const db = store();
  const keys = spendKeys(now);
  const dayScope = `day:${keys.day}`;
  const monthScope = `month:${keys.month}`;
  db.exec("BEGIN IMMEDIATE");
  try {
    const dayUsed = used(db, dayScope);
    const monthUsed = used(db, monthScope);
    if (
      (limits.perMonth > 0 && monthUsed >= limits.perMonth) ||
      (limits.perDay > 0 && dayUsed >= limits.perDay)
    ) {
      db.exec("ROLLBACK");
      return false;
    }
    // A zero limit disables that window, so "0 >= 0" never blocks; the
    // counter still increments for visibility in readSpend.
    const increment = db.prepare(
      `INSERT INTO model_spend (scope, used) VALUES (?, 1)
       ON CONFLICT(scope) DO UPDATE SET used = used + 1`,
    );
    increment.run(dayScope);
    increment.run(monthScope);
    // Keep the tiny table bounded: a few hundred day/month keys is years of history.
    const count = db.prepare("SELECT COUNT(*) AS n FROM model_spend").get() as { n: number };
    if (count.n > MAX_TRACKED_KEYS) {
      db.prepare(
        "DELETE FROM model_spend WHERE scope IN (SELECT scope FROM model_spend ORDER BY scope LIMIT ?)",
      ).run(Math.floor(MAX_TRACKED_KEYS / 2));
    }
    db.exec("COMMIT");
    return true;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

/** Test and ops helper: close the SQLite handle so a temp store can be removed. */
export function resetSpendGuardForTests(): void {
  try {
    closeStore();
  } catch {
    // already closed
  }
}
