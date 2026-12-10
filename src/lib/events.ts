export type EventName = "turn_end" | "lock_quote" | "lock_blocked" | "bind_cover";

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
