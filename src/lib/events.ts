export type EventName =
  | "turn_end"
  | "lock_quote"
  | "lock_blocked"
  | "bind_cover"
  | "report_figure"
  | "gp_plan"
  | "gp_journey"
  | "gp_rerun";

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
  /**
   * Allowlisted reason category: a figure report reason, an answer-plan
   * reason, a journey stage or a rerun outcome. Never free text.
   */
  reason?: string;
  /** GP pilot: the answer-plan view selected for a finished turn. Allowlisted. */
  view?: string;
  /** GP pilot: the scenario's GP visit count. A count, never an amount. */
  visits?: number;
  /** GP pilot: the submission id joining journey stages to a rerun outcome. */
  requestId?: string;
  /** GP pilot: milliseconds from the first local edit to submission. */
  editMs?: number;
  /** GP pilot: milliseconds from submission to the accepted receipt. */
  runMs?: number;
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
  /** Coarse GP pilot telemetry: plan activations, journey stages, rerun outcomes. */
  gp: GpSignals;
}

export interface GpSignals {
  /** Finished turns with a recorded answer plan. */
  plans: number;
  /** Plans that selected the GP pair view. */
  gpActivations: number;
  journeysSubmitted: number;
  journeysCompleted: number;
  journeysSendFailed: number;
  /** Rerun requests the server verified against the recorded turn. */
  rerunsVerified: number;
  /** Rerun requests the server refused: flag off, proof or pair failure. */
  rerunsRejected: number;
  /** p95 of first-edit-to-submit, milliseconds. */
  editMsP95: number | null;
  /** Median of submit-to-receipt, milliseconds. */
  runMsMedian: number | null;
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid];
}

function percentile(values: readonly number[], fraction: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil(fraction * sorted.length) - 1)];
}

function durations(values: (number | undefined)[]): number[] {
  return values.filter(
    (ms): ms is number => typeof ms === "number" && Number.isFinite(ms) && ms >= 0,
  );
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
  const plans = unique.filter((event) => event.name === "gp_plan");
  const journeys = unique.filter((event) => event.name === "gp_journey");
  const reruns = unique.filter((event) => event.name === "gp_rerun");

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
    gp: {
      plans: plans.length,
      gpActivations: plans.filter((event) => event.view === "pair").length,
      journeysSubmitted: journeys.filter((event) => event.reason === "submitted").length,
      journeysCompleted: journeys.filter((event) => event.reason === "completed").length,
      journeysSendFailed: journeys.filter((event) => event.reason === "send-failed").length,
      rerunsVerified: reruns.filter((event) => event.reason === "verified").length,
      rerunsRejected: reruns.filter((event) => event.reason?.startsWith("rejected") ?? false)
        .length,
      editMsP95: percentile(durations(journeys.map((event) => event.editMs)), 0.95),
      runMsMedian: median(durations(journeys.map((event) => event.runMs))),
    },
  };
}
