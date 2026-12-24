"use client";

import { SlidersHorizontal } from "@phosphor-icons/react";
import { useTurnValue } from "@/components/turn-state-context";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";
import { MICRO_TOOL_LABELS, runMicroTool, type MicroToolId } from "@/lib/micro-tool";
import { formatZar } from "@/lib/engine/money";

/**
 * A constrained micro-tool: renders an engine-backed interactive widget. The
 * model may choose the tool id and its inputs; every figure comes from the
 * named engine function, never from the model. Leads with each plan's catch
 * before showing the rand total and keeps a 44px touch target on the slider.
 */
export function MicroTool({
  id = "gp-compare",
  planA,
  planB,
  stateKey,
  initialVisits = 4,
}: {
  id?: MicroToolId;
  planA: string;
  planB: string;
  /** Optional turn-scoped state key shared with sibling blocks in the reply. */
  stateKey?: string;
  initialVisits?: number;
}) {
  const [visits, setVisits] = useTurnValue<number>(stateKey ?? "gpVisits", initialVisits);
  const label = MICRO_TOOL_LABELS[id];
  const result = runMicroTool(id, { planA, planB, visits });
  const firstPlan = MEDICAL_PLANS.find((p) => p.id === planA);
  const secondPlan = MEDICAL_PLANS.find((p) => p.id === planB);
  const firstLabel = firstPlan ? `${firstPlan.scheme} ${firstPlan.plan}` : planA;
  const secondLabel = secondPlan ? `${secondPlan.scheme} ${secondPlan.plan}` : planB;

  return (
    <section aria-label={label} className="rounded-card border border-line bg-shell p-4 text-body">
      <header className="mb-2 flex items-center gap-2 text-body font-semibold text-ink">
        <SlidersHorizontal aria-hidden className="size-4 shrink-0" weight="bold" />
        {label}
      </header>
      <label className="block text-callout text-ink-muted">
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          <span>GP visits per year</span>
          <span className="font-semibold tabular-nums text-ink">{visits}</span>
        </span>
        <input
          type="range"
          min={0}
          max={24}
          step={1}
          value={visits}
          aria-valuetext={`${visits} GP ${visits === 1 ? "visit" : "visits"} per year`}
          onChange={(e) => setVisits(Number(e.target.value))}
          className="mt-1 min-h-11 w-full cursor-pointer accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        />
      </label>
      {result && (
        <dl className="mt-3 grid gap-2.5 border-t border-line/60 pt-3 tabular-nums">
          <div className="grid gap-0.5">
            <dt className="text-callout font-medium text-ink">{firstLabel}</dt>
            <dd className="flex flex-col gap-0.5">
              {firstPlan?.finePrintCatch && (
                <span className="text-callout text-catch">{firstPlan.finePrintCatch}</span>
              )}
              <span className="text-callout font-semibold text-ink">
                {formatZar(result.first)}
              </span>
            </dd>
          </div>
          <div className="grid gap-0.5">
            <dt className="text-callout font-medium text-ink">{secondLabel}</dt>
            <dd className="flex flex-col gap-0.5">
              {secondPlan?.finePrintCatch && (
                <span className="text-callout text-catch">{secondPlan.finePrintCatch}</span>
              )}
              <span className="text-callout font-semibold text-ink">
                {formatZar(result.second)}
              </span>
            </dd>
          </div>
          {result.switchAt !== null && (
            <p className="text-callout text-ink-muted">
              Plans switch at {result.switchAt} {result.switchAt === 1 ? "visit" : "visits"}.
            </p>
          )}
        </dl>
      )}
    </section>
  );
}
