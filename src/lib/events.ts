export type EventName = "turn_end" | "lock_quote" | "lock_blocked" | "bind_cover" | "report_figure";

export interface AppEvent {
  id: string;
  name: EventName;
  at: number;
  turnId?: string;
  turnOk?: boolean;
  /** Why a lock was refused, when the server refused it. */
  code?: string;
  figures?: number;
  traced?: number;
  calls?: number;
  errorCount?: number;
  productId?: string;
  category?: string;
  monthlyZar?: number;
  decisionMs?: number;
  reference?: string;
  /** Whether the person asked for one callback when they saved the record. */
  callbackRequested?: boolean;
  /** Chat the event belongs to, so erasure can reach events with no turn (live locks). */
  chatId?: string;
  /** Decision the event belongs to, for the same erasure reach. */
  decisionId?: string;
  /** Figure field a reader reported as wrong. An allowlisted key, never free text. */
  field?: string;
  /** Allowlisted reason category for a figure report. Never free text. */
  reason?: string;
}

export interface Signals {
  turns: number;
  unverifiedTurns: number;
  /** Slop meter: the share of finished answers whose figures failed the rate table check. */
  revertRate: number | null;
  /** Median milliseconds from a finished answer to the quote it produced. */
  medianDecisionMs: number | null;
  locks: number;
  binds: number;
  /** Locks taken on an answer that had already failed the check. Should stay at 0. */
  locksFromUnverifiedTurns: number;
  /** Share of failed answers that never produced a shortlisted quote. */
  killRate: number | null;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid];
}

/** Deterministic ids mean a replayed page load does not inflate the counters. */
export function dedupe(events: readonly AppEvent[]): AppEvent[] {
  const byId = new Map<string, AppEvent>();
  for (const event of events) byId.set(event.id, event);
  return [...byId.values()].sort((a, b) => a.at - b.at);
}

/**
 * Builder primacy landed 2026-12-09 local (PRODUCT_GOAL decision log;
 * commit 3550fd0 at 2026-12-09 00:20 +0200). Signals quoted across that
 * instant blend two architectures, so the post-cutoff segment is the
 * number to manage to (plan 037 Stream B.2).
 */
export const BUILDER_PRIMACY_CUTOFF_MS = Date.parse("2026-12-08T22:20:00.000Z");

/** Signals over events at or after `sinceMs` only. */
export function summariseSince(events: readonly AppEvent[], sinceMs: number): Signals {
  return summarise(events.filter((event) => event.at >= sinceMs));
}

export interface RollingRevertRate {
  /** Revert share over the last full window, or null until the window fills. */
  rate: number | null;
  windowTurns: number;
  unverifiedTurns: number;
}

/**
 * Revert rate over the most recent `window` finished turns, optionally
 * restricted to one category (uncategorised turns are excluded when a
 * category is given, since old rows carry none). Partial windows report
 * null: the rate is noise until the window is full.
 */
export function rollingRevertRate(
  events: readonly AppEvent[],
  options: { window?: number; category?: string } = {},
): RollingRevertRate {
  const window = options.window ?? 100;
  let turns = dedupe(events).filter((event) => event.name === "turn_end");
  if (options.category) turns = turns.filter((event) => event.category === options.category);
  if (turns.length < window) {
    return {
      rate: null,
      windowTurns: turns.length,
      unverifiedTurns: turns.filter((event) => event.turnOk === false).length,
    };
  }
  const recent = turns.slice(-window);
  const unverified = recent.filter((event) => event.turnOk === false).length;
  return { rate: unverified / window, windowTurns: window, unverifiedTurns: unverified };
}

export function summarise(events: readonly AppEvent[]): Signals {
  const unique = dedupe(events);
  const turns = unique.filter((event) => event.name === "turn_end");
  const unverified = turns.filter((event) => event.turnOk === false);
  const locks = unique.filter((event) => event.name === "lock_quote");
  const binds = unique.filter((event) => event.name === "bind_cover");
  const lockAttemptsOnUnverified = locks.filter((event) => event.turnOk === false);

  const decisionTimes = locks
    .map((event) => event.decisionMs)
    .filter((ms): ms is number => typeof ms === "number" && Number.isFinite(ms) && ms >= 0);

  return {
    turns: turns.length,
    unverifiedTurns: unverified.length,
    revertRate: turns.length > 0 ? unverified.length / turns.length : null,
    medianDecisionMs: median(decisionTimes),
    locks: locks.length,
    binds: binds.length,
    locksFromUnverifiedTurns: lockAttemptsOnUnverified.length,
    killRate:
      unverified.length > 0
        ? Math.max(0, 1 - lockAttemptsOnUnverified.length / unverified.length)
        : null,
  };
}
