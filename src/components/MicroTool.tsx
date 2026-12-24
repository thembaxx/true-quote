"use client";

import { SlidersHorizontal } from "@phosphor-icons/react";
import { useTurnValue } from "@/components/turn-state-context";
import { MICRO_TOOL_LABELS, runMicroTool, type MicroToolId } from "@/lib/micro-tool";
import { formatZar } from "@/lib/engine/money";

/**
 * A constrained micro-tool: renders an engine-backed interactive widget. The
 * model may choose the tool id and its inputs; every figure comes from the
 * named engine function, never from the model.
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
  return (
    <section aria-label={label} className="rounded-card border border-line bg-shell p-4">
      <header className="mb-2 flex items-center gap-2 text-body font-semibold">
        <SlidersHorizontal aria-hidden className="size-4" weight="bold" />
        {label}
      </header>
      <label className="block text-footnote text-ink-muted">
        GP visits per year: {visits}
        <input
          type="range"
          min={0}
          max={24}
          value={visits}
          onChange={(e) => setVisits(Number(e.target.value))}
          className="mt-1 w-full"
        />
      </label>
      {result && (
        <p className="mt-3 text-body">
          {planA}: {formatZar(result.first)}, {planB}: {formatZar(result.second)}
          {result.switchAt !== null && (
            <span className="block text-footnote text-ink-muted">
              Plans switch at {result.switchAt} visits.
            </span>
          )}
        </p>
      )}
    </section>
  );
}
