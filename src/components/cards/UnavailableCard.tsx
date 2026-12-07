"use client";

import { Compass } from "@phosphor-icons/react";
import { Card } from "@/components/ui/Card";

/**
 * A quiet notice for a question the desk cannot answer with the data or tools it
 * has. It states the gap, never a figure, and offers what is still possible. A
 * failed or stopped run is the app's own error surface, not this card.
 */
export function UnavailableCard({
  title,
  reason,
  canStill,
  nextStep,
}: {
  title: string;
  reason: string;
  canStill?: string;
  nextStep?: string;
}) {
  return (
    <Card
      as="article"
      className="flex w-full flex-col gap-2.5 p-4 sm:p-5"
    >
      <div className="flex items-start gap-2.5">
        <Compass
          aria-hidden
          className="mt-0.5 size-4 shrink-0 text-ink-subtle"
          weight="duotone"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-pretty text-title-3 font-semibold text-ink">{title}</h3>
          <p className="text-pretty break-words text-body leading-relaxed text-ink-muted">
            {reason}
          </p>
        </div>
      </div>

      {canStill && (
        <div className="border-t border-line pt-2.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-subtle">
            What I can still do
          </p>
          <p className="mt-1 text-pretty break-words text-body leading-relaxed text-ink">
            {canStill}
          </p>
        </div>
      )}

      {nextStep && (
        <p className="break-words font-mono text-body leading-relaxed text-ink-subtle">
          {nextStep}
        </p>
      )}
    </Card>
  );
}
