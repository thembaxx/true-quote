/**
 * The editable scenario state for one turn's interactive comparison.
 *
 * The immutable baseline (what the turn was actually priced and recorded on)
 * is kept separate from the live draft, so a reset restores the recorded
 * assumption and a newer edit is never overwritten by an older result. State
 * is keyed by turn, scope and the ordered product IDs — never by price, rank
 * or an incoming packet — and a restored draft is revalidated against the
 * baseline before it is trusted.
 *
 * Pure: no React, no storage. Session persistence and temporary mode live in
 * the caller (components/live/useLiveDraft.ts), which revalidates on restore.
 */
import { MAX_GP_VISITS } from "@/lib/engine/explore";

const SCENARIO_STATUSES = ["pristine", "editing", "submitted", "completed", "stale"] as const;
export type ScenarioStatus = (typeof SCENARIO_STATUSES)[number];

export type ScenarioScope = "premium_plus_gp";

export interface ScenarioBaseline {
  turnId: string;
  /** The ordered product IDs the baseline was priced on. */
  ids: readonly string[];
  scope: ScenarioScope;
  /** Recorded inputs; an explicit zero stays zero and is never read as missing. */
  inputs: Readonly<Record<string, number>>;
}

export interface ScenarioState {
  baseline: ScenarioBaseline;
  /** The live draft inputs; starts equal to the baseline and moves on edit. */
  draft: Readonly<Record<string, number>>;
  revision: number;
  status: ScenarioStatus;
  /** The revision a completion must match, set when a rerun is submitted. */
  submittedRevision: number | null;
}

export interface ScenarioCompletion {
  /** The revision this completion was requested at. */
  revision: number;
  /** The ordered IDs the completion returned; must match the baseline. */
  ids: readonly string[];
  scope: ScenarioScope;
}

/** A stable storage key: turn, then scope, then the ordered product IDs. */
export function gpScenarioKey(turnId: string, ids: readonly string[]): string {
  return `truequote.whatif.${turnId}.gp.premium_plus_gp.${ids.join(".")}`;
}

export function createScenarioState(baseline: ScenarioBaseline): ScenarioState {
  return {
    baseline,
    draft: { ...baseline.inputs },
    revision: 0,
    status: "pristine",
    submittedRevision: null,
  };
}

/** Merge an edit into the draft. An edit during a run moves the draft, never
 * the request already sent; the revision advances so a stale completion is
 * recognisable. */
export function editScenario(
  state: ScenarioState,
  patch: Readonly<Record<string, number>>,
): ScenarioState {
  const draft = { ...state.draft, ...patch };
  if (sameInputs(draft, state.draft)) return state;
  return {
    ...state,
    draft,
    revision: state.revision + 1,
    status: "editing",
  };
}

/** Restore the recorded assumption. Reset sticks across a reopen because the
 * caller rewrites the stored draft with these same baseline values. */
export function resetScenario(state: ScenarioState): ScenarioState {
  if (sameInputs(state.draft, state.baseline.inputs) && state.status === "pristine") {
    return state;
  }
  return {
    ...state,
    draft: { ...state.baseline.inputs },
    revision: state.revision + 1,
    status: "pristine",
    submittedRevision: null,
  };
}

/** Snapshot the current draft as a submitted rerun request. */
export function submitScenario(state: ScenarioState): ScenarioState {
  return {
    ...state,
    status: "submitted",
    submittedRevision: state.revision,
  };
}

/**
 * Accept a completion only when it matches the submitted revision, scope and
 * ordered IDs. A draft that moved ahead keeps its newer edits; an older result
 * can never clear them, and a mismatched completion leaves the state untouched.
 */
export function completeScenario(
  state: ScenarioState,
  completion: ScenarioCompletion,
): { ok: boolean; state: ScenarioState } {
  if (state.submittedRevision === null) return { ok: false, state };
  if (completion.revision !== state.submittedRevision) return { ok: false, state };
  if (completion.scope !== state.baseline.scope) return { ok: false, state };
  if (!sameIds(completion.ids, state.baseline.ids)) return { ok: false, state };
  // The draft may have moved ahead while the request ran; keep those edits.
  const status: ScenarioStatus = sameInputs(state.draft, state.baseline.inputs)
    ? "pristine"
    : "editing";
  return {
    ok: true,
    state: { ...state, status, submittedRevision: null },
  };
}

function sameIds(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, i) => id === b[i]);
}

function sameInputs(
  a: Readonly<Record<string, number>>,
  b: Readonly<Record<string, number>>,
): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const key of keys) if (a[key] !== b[key]) return false;
  return true;
}

/** A whole visit count in the engine's range, or null when not a valid count. */
export function validVisits(value: unknown): value is number {
  return (
    typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= MAX_GP_VISITS
  );
}

/**
 * Revalidate a restored draft against the baseline and the offers actually
 * present. A draft is trusted only when the ordered IDs still match, the scope
 * is supported and every visit count is valid; anything else is dropped and
 * the caller starts from the baseline. This is what makes a reload or a
 * temporary-session restore safe.
 */
export function restoreScenario(
  stored: unknown,
  baseline: ScenarioBaseline,
  presentIds: readonly string[],
): ScenarioState | null {
  if (!isScenarioState(stored)) return null;
  if (stored.baseline.turnId !== baseline.turnId) return null;
  if (stored.baseline.scope !== baseline.scope) return null;
  if (!sameIds(stored.baseline.ids, baseline.ids)) return null;
  if (!baseline.ids.every((id) => presentIds.includes(id))) return null;
  // Every baseline input must be present and valid in the draft. A stored
  // state with a matching identity but an empty draft would otherwise restore
  // as zeros (the callers' `?? 0` fallback) instead of the recorded counts.
  // An explicit zero is a valid value and stays valid.
  for (const key of Object.keys(baseline.inputs)) {
    if (!validVisits(stored.draft[key])) return null;
  }
  for (const key of Object.keys(stored.draft)) {
    if (!validVisits(stored.draft[key])) return null;
  }
  return {
    ...stored,
    baseline,
    status: stored.status === "submitted" ? "editing" : stored.status,
    submittedRevision: null,
  };
}

export function isScenarioState(value: unknown): value is ScenarioState {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<ScenarioState>;
  const baseline = candidate.baseline;
  if (typeof baseline !== "object" || baseline === null) return false;
  if (typeof (baseline as ScenarioBaseline).turnId !== "string") return false;
  if (!Array.isArray((baseline as ScenarioBaseline).ids)) return false;
  if (typeof (baseline as ScenarioBaseline).scope !== "string") return false;
  if (typeof (baseline as ScenarioBaseline).inputs !== "object") return false;
  if (typeof candidate.draft !== "object" || candidate.draft === null) return false;
  if (
    typeof candidate.revision !== "number" ||
    !Number.isSafeInteger(candidate.revision) ||
    candidate.revision < 0
  )
    return false;
  if (!candidate.status || !SCENARIO_STATUSES.includes(candidate.status)) return false;
  return true;
}
