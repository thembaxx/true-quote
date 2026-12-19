"use client";

import { Figure, type FigureTone } from "@/components/ui/Figure";

/**
 * A headline amount with an optional second amount beneath it and an optional
 * scope line. Both amounts arrive pre-formatted and already verified: this
 * component adds no arithmetic, so it can never create a figure.
 */
export function MoneyPair({
  primary,
  cadence,
  secondary,
  secondaryLabel,
  caption,
  tone = "ink",
  className = "",
}: {
  primary: string;
  /** Unit on the headline baseline, e.g. "/ month". */
  cadence?: string;
  /** A pre-formatted companion amount, e.g. the monthly premium under a year. */
  secondary?: string;
  /** What the second amount is, e.g. "premium / month". */
  secondaryLabel?: string;
  /** One short scope line. Never a figure the rate table did not carry. */
  caption?: string;
  tone?: FigureTone;
  className?: string;
}) {
  return (
    <span className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <span className="flex flex-wrap items-baseline gap-x-2">
        <Figure value={primary} size="figure" tone={tone} />
        {cadence && (
          <span key={cadence} className="price-period text-footnote text-ink-subtle">
            {cadence}
          </span>
        )}
      </span>

      {secondary && (
        <span className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="figure text-figure-row font-semibold text-ink-muted tabular-nums">
            {secondary}
          </span>
          {secondaryLabel && (
            <span className="text-footnote text-ink-subtle">{secondaryLabel}</span>
          )}
        </span>
      )}

      {caption && <span className="text-footnote text-ink-subtle">{caption}</span>}
    </span>
  );
}
