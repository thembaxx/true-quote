"use client";

import { useState } from "react";
import { Stepper } from "@/components/ui/Stepper";
import { MAX_GP_VISITS } from "@/lib/engine/explore";
import { formatZar } from "@/lib/engine/money";
import { describeGpOutcome, offerSeriesLabel, resolveGpPair } from "@/lib/gp-comparison";
import {
  annualEligibility,
  composeAnnualRerun,
  type AnnualRerunInputs,
} from "@/lib/annual-handoff";
import {
  createScenarioState,
  editScenario,
  gpScenarioKey,
  resetScenario,
  restoreScenario,
  validVisits,
  type ScenarioBaseline,
  type ScenarioState,
} from "@/lib/scenario-state";
import type { InlineOffer } from "@/lib/inline-result";
import { usePersistLiveDraft, useScenarioDraft } from "./live/useLiveDraft";

/**
 * One relevant adjustment for a medical comparison: expected GP visits.
 *
 * The annual cost of the two plans updates from the rate table as the count
 * changes. No figure is invented: `compareGp` reads the same benchmark the
 * full GP tool uses, and the switch, tie and identical wording comes from the
 * shared `describeGpOutcome` so the inline stepper and the expanded GP tool
 * can never drift. An explicit second selection wins; a named plan that is
 * absent is reported, never silently substituted. The count is a session draft
 * keyed by turn and the ordered product IDs, and a reset restores the recorded
 * assumption.
 */
export function InlineGpAdjustment({
  offers,
  best,
  initial,
  recorded,
  onVisitsChange,
  secondId,
  blocked,
  turnId,
  adaptive = true,
  annualInputs,
  onRerunAnnual,
}: {
  initial?: number;
  /** The recorded/submitted count the reset restores and the result is labelled with. */
  recorded?: number;
  onVisitsChange?: (visits: number) => void;
  offers: InlineOffer[];
  best: InlineOffer;
  /** An explicit comparison plan; wins over the next eligible offer. */
  secondId?: string | null;
  /** Products blocked from the pair (failed checks, pauses). */
  blocked?: ReadonlySet<string>;
  /** Turn id, so an uncontrolled count survives as a session draft. */
  turnId?: string;
  /**
   * The adaptive GP view is active (the selector chose the pair and the rollout
   * flag is on). Off restores the original reply: the plain scope line, with no
   * extra statement or reset. The spoken status and the two costs stay either
   * way, in neutral ink.
   */
  adaptive?: boolean;
  /** The confirmed annual inputs, when this turn can be repriced for a year. */
  annualInputs?: AnnualRerunInputs | null;
  /** Sends the rebuilt full-year request through the existing refinement flow. */
  onRerunAnnual?: (text: string) => void;
}) {
  const ids = offers.map((offer) => offer.productId);
  const key = turnId && !onVisitsChange ? gpScenarioKey(turnId, ids) : null;
  const stored = useScenarioDraft(key);
  const startingVisits = validVisits(initial) ? initial : 0;
  const baseline: ScenarioBaseline = {
    turnId: turnId ?? "",
    ids,
    scope: "premium_plus_gp",
    inputs: { gpVisitsPerYear: startingVisits },
  };
  const [state, setState] = useState<ScenarioState>(() => {
    const restored = key ? restoreScenario(stored, baseline, ids) : null;
    return restored ?? createScenarioState(baseline);
  });
  const original = validVisits(recorded) ? recorded : 0;
  const visits = onVisitsChange
    ? validVisits(initial)
      ? initial
      : 0
    : (state.draft.gpVisitsPerYear ?? 0);
  // Persist the whole scenario state so a reload revalidates the ordered IDs,
  // scope and counts before trusting it; a temporary branch never writes.
  usePersistLiveDraft(key, state as unknown as Record<string, unknown>);

  const change = (next: number) => {
    if (onVisitsChange) {
      onVisitsChange(next);
      return;
    }
    setState((current) => editScenario(current, { gpVisitsPerYear: next }));
  };
  const reset = () => {
    if (onVisitsChange) {
      onVisitsChange(original);
      return;
    }
    setState((current) => resetScenario(current));
  };

  const pair = resolveGpPair(offers, { firstId: best.productId, secondId, blocked });
  if (!pair.ok) return null;
  const [first, second] = pair.pair;
  const outcome = describeGpOutcome(first, second, visits);
  // A full-year rerun may only claim to compare both plans when both are in
  // this result set: a limited result can omit one ("outside returned
  // results"), and a plan no table knows is unavailable. Only a comparable
  // pair earns the rerun offer and its eligibility claim.
  const annualEligible = annualInputs
    ? annualEligibility(offers, [first.productId, second.productId])
    : null;

  return (
    <div data-inline-adjustment="" className="rounded-input bg-inset/60 px-3 py-2">
      <div className="flex flex-col gap-1">
        <Stepper
          inline
          label={onVisitsChange ? "GP visits per year" : "GP visits a year"}
          value={visits}
          min={0}
          max={MAX_GP_VISITS}
          onChange={change}
        />
        <span className="text-caption text-ink-muted">
          {adaptive
            ? "Yearly premiums + GP costs only · among these plans"
            : "Yearly premiums + GP costs only"}
        </span>
        {outcome.first !== null && outcome.second !== null && (
          <dl className="mt-1 grid min-w-0 grid-cols-2 divide-x divide-line border-t border-line pt-2">
            {[
              { offer: first, amount: outcome.first },
              { offer: second, amount: outcome.second },
            ].map(({ offer, amount }) => (
              <div
                key={offer.productId}
                className="grid min-w-0 grid-rows-[1fr_auto] first:pr-2 last:pl-3"
              >
                <dt className="min-w-0 break-words text-caption text-ink-muted">
                  {offerSeriesLabel(offer)}
                </dt>
                <dd
                  key={amount}
                  className="figure wrap-anywhere text-figure-row font-semibold text-ink"
                >
                  {formatZar(amount)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      {/* Neutral ink: "cheaper" is a fact about these plans, not an endorsement. */}
      <p role="status" className="mt-1 text-caption font-medium text-ink">
        {outcome.statusText}
      </p>
      {adaptive && (
        <p className="mt-1 text-pretty text-caption text-ink-muted">{outcome.statement}</p>
      )}
      {adaptive && visits !== original && (
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption text-ink-muted">
          <span>
            Showing {visits} {visits === 1 ? "visit" : "visits"}
            {validVisits(recorded) ? ` · recorded ${original}` : ""}
          </span>
          <button
            type="button"
            className="min-h-11 rounded-xs font-medium text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            onClick={reset}
          >
            Reset to {original} {original === 1 ? "visit" : "visits"}
          </button>
          {annualInputs && onRerunAnnual && annualEligible === "comparable" && (
            <button
              type="button"
              className="min-h-11 rounded-xs font-medium text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              onClick={() => {
                const text = composeAnnualRerun(annualInputs, visits);
                if (text) onRerunAnnual(text);
              }}
            >
              Recalculate the full year
            </button>
          )}
        </div>
      )}
      {annualInputs && annualEligible !== null && annualEligible !== "comparable" && (
        <p className="mt-1 text-pretty text-caption text-ink-muted">
          {annualEligible === "outside-results"
            ? "One of these plans is outside the returned results, so a full-year rerun cannot compare both."
            : "These plans cannot be repriced for a full year."}
        </p>
      )}
    </div>
  );
}
