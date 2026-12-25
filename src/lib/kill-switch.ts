/**
 * Per-category kill switches and the rolling revert auto-pause (plan 037,
 * "Shipping safely" items 1-2).
 *
 * Two switch modes, because they guard different failures:
 * - `paused`: a data or sourcing breach. The category surface stops and the
 *   desk answers with the existing UnavailableCard via the gate-card path.
 *   The deterministic builder must NOT render here: it copies tool rows
 *   faithfully, including a wrong one.
 * - `builder-only`: a grounding breach. The model may still call tools, but
 *   its composed spec is never grafted or fallen back to; priced cards come
 *   from the deterministic builder alone.
 *
 * Manual switches come from server env, read per request (never
 * NEXT_PUBLIC_: a switch that needs a rebuild is a deploy, not a switch).
 * The auto-pause verdict is derived from the persisted journal, so it
 * survives restarts and self-heals as bad turns age out of the window.
 */
import type { DeskCategory } from "./categories";

export type ModelSurface = "model" | "builder-only" | "paused";

export const DESK_CATEGORIES: readonly DeskCategory[] = ["medical", "insurance", "credit"];

export const DEFAULT_REVERT_PAUSE_WINDOW = 100;
export const DEFAULT_REVERT_PAUSE_RATE = 0.05;
const MAX_REVERT_PAUSE_WINDOW = 1000;

function isDeskCategory(value: string): value is DeskCategory {
  return (DESK_CATEGORIES as readonly string[]).includes(value);
}

/**
 * A comma-separated category list from env, validated against the desk
 * categories. Unknown names are dropped, never guessed at: a typo must not
 * pause (or fail to pause) the wrong surface silently in some other way
 * than doing nothing.
 */
export function parseCategoryList(value: string | undefined): Set<DeskCategory> {
  const found = new Set<DeskCategory>();
  if (!value) return found;
  for (const part of value.split(",")) {
    const name = part.trim().toLowerCase();
    if (isDeskCategory(name)) found.add(name);
  }
  return found;
}

/** Categories paused outright (data/sourcing breach). Env: PAUSED_CATEGORIES. */
export function parsePausedCategories(env: NodeJS.ProcessEnv = process.env): Set<DeskCategory> {
  return parseCategoryList(env.PAUSED_CATEGORIES);
}

/** Categories forced to builder-only (grounding breach). Env: BUILDER_ONLY_CATEGORIES. */
export function parseBuilderOnlyCategories(
  env: NodeJS.ProcessEnv = process.env,
): Set<DeskCategory> {
  return parseCategoryList(env.BUILDER_ONLY_CATEGORIES);
}

/**
 * The view-specific rollout flag for the adaptive GP pair view (plan:
 * "Intelligent UI for True Quote"). It sits alongside the category controls but
 * gates a presentation decision, not pricing: turning it off restores the
 * original reply without rewriting any recorded turn.
 *
 * Enable only on a controlled deployment. Unset or unknown means off.
 */
export function parseAdaptiveGpView(
  value: string | undefined = process.env.ADAPTIVE_GP_VIEW,
): boolean {
  return /^(1|true|on)$/i.test(value?.trim() ?? "");
}

/** Stable per-chat sampling. Use an isolated staff deployment for internal trials. */
export function gpPilotEnabled(
  chatId: string,
  percent = process.env.ADAPTIVE_GP_PERCENT ?? "100",
  cohort = process.env.ADAPTIVE_GP_COHORT ?? "known_base_reversal",
) {
  if (
    !parseAdaptiveGpView() ||
    cohort !== "known_base_reversal" ||
    !/^(?:100|[1-9]?\d)$/.test(percent)
  )
    return false;
  let bucket = 0;
  for (const char of chatId) bucket = (Math.imul(bucket, 31) + char.charCodeAt(0)) >>> 0;
  return bucket % 100 < Number(percent);
}

/** Rolling window size for the auto-pause. Env: REVERT_PAUSE_WINDOW. */
export function parseRevertPauseWindow(env: NodeJS.ProcessEnv = process.env): number {
  const parsed = Number(env.REVERT_PAUSE_WINDOW);
  if (!env.REVERT_PAUSE_WINDOW || !Number.isFinite(parsed) || parsed < 1) {
    return DEFAULT_REVERT_PAUSE_WINDOW;
  }
  return Math.min(Math.floor(parsed), MAX_REVERT_PAUSE_WINDOW);
}

/**
 * Revert rate that trips the auto-pause, as a fraction in (0, 1].
 * Env: REVERT_PAUSE_RATE. Anything outside that band keeps the default:
 * 0 would pause the model path on any window, which is a manual switch's job.
 */
export function parseRevertPauseRate(env: NodeJS.ProcessEnv = process.env): number {
  const parsed = Number(env.REVERT_PAUSE_RATE);
  if (!env.REVERT_PAUSE_RATE || !Number.isFinite(parsed) || parsed <= 0 || parsed > 1) {
    return DEFAULT_REVERT_PAUSE_RATE;
  }
  return parsed;
}

export interface RollingRevertVerdict {
  /** True only on a full window whose revert share exceeds the threshold. */
  breached: boolean;
  /** Revert share over the window, or null when the window is not full yet. */
  rate: number | null;
  windowTurns: number;
  unverifiedTurns: number;
}

/**
 * The auto-pause verdict over the last `window` finished turns (oldest
 * first in, `turnOk === false` counts as a revert). A partial window never
 * breaches: at small samples the rate is noise, and plan 037 forbids
 * managing to it.
 */
export function rollingRevertVerdict(
  turns: readonly { turnOk?: boolean }[],
  window: number,
  threshold: number,
): RollingRevertVerdict {
  if (turns.length < window) {
    return { breached: false, rate: null, windowTurns: turns.length, unverifiedTurns: 0 };
  }
  const recent = turns.slice(-window);
  const unverified = recent.filter((turn) => turn.turnOk === false).length;
  const rate = unverified / window;
  return { breached: rate > threshold, rate, windowTurns: window, unverifiedTurns: unverified };
}

/**
 * Which surface a category gets on this request. Manual pause wins over
 * everything; a journal breach or a manual builder-only flag demotes the
 * model to builder-only; otherwise the model runs as before.
 */
export function modelSurfaceFor(
  category: DeskCategory,
  options: {
    paused?: ReadonlySet<DeskCategory>;
    builderOnly?: ReadonlySet<DeskCategory>;
    journalBreached?: boolean;
  } = {},
): ModelSurface {
  if (options.paused?.has(category)) return "paused";
  if (options.builderOnly?.has(category) || options.journalBreached) return "builder-only";
  return "model";
}
