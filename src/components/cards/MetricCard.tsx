"use client";

import { SealCheck, WarningCircle } from "@phosphor-icons/react";
import { Card } from "@/components/ui/Card";
import { Figure } from "@/components/ui/Figure";
import { formatZar } from "@/lib/engine/money";

const CADENCE_LABEL = {
  month: "/ month",
  year: "/ year",
  term: "over the term",
  once: "once-off",
} as const;

const TONE = {
  emerald: "verify",
  amber: "warn",
  neutral: "ink",
} as const;

/** A single headline figure with its label and hint. Colour never carries meaning alone. */
export function MetricCard({
  label,
  value,
  amountZar,
  cadence,
  hint,
  tone = "neutral",
  variant = "card",
}: {
  label: string;
  value: string;
  /** Typed twin of `value`: when present the figure is formatted from this number. */
  amountZar?: number;
  cadence?: "month" | "year" | "term" | "once";
  hint?: string;
  tone?: "emerald" | "amber" | "neutral";
  variant?: "card" | "row";
}) {
  const toneName = TONE[tone];
  // The typed amount wins over parsing the display text; the string stays as
  // the accessible rendering for turns emitted before amountZar existed.
  const displayValue =
    amountZar !== undefined
      ? cadence
        ? `${formatZar(amountZar)} ${CADENCE_LABEL[cadence]}`
        : formatZar(amountZar)
      : value;
  const isFigure = displayValue.length <= 48 && !/[.!?]\s/.test(displayValue);

  if (variant === "row") {
    return (
      <div className="flex items-baseline justify-between gap-4 py-2.5">
        <span className="text-footnote text-ink-muted">{label}</span>
        {isFigure ? (
          <Figure value={displayValue} size="row" tone={toneName} />
        ) : (
          <span className="max-w-[34ch] text-right text-footnote leading-snug text-ink">
            {displayValue}
          </span>
        )}
      </div>
    );
  }

  return (
    <Card as="article" className="flex h-full flex-col gap-3 p-3">
      <div className="flex flex-1 flex-col gap-2.5 rounded-row bg-inset px-4 py-3.5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-caption font-medium leading-none text-ink-subtle">{label}</p>
          {tone !== "neutral" && (
            <span
              className={
                "inline-flex shrink-0 items-center gap-1 text-micro font-semibold " +
                (tone === "emerald" ? "text-verify" : "text-warn")
              }
            >
              {tone === "emerald" ? (
                <SealCheck aria-hidden className="size-3.5" weight="fill" />
              ) : (
                <WarningCircle aria-hidden className="size-3.5" weight="fill" />
              )}
              {tone === "emerald" ? "Good" : "Watch"}
            </span>
          )}
        </div>
        {isFigure ? (
          <Figure value={displayValue} size="figure" tone={toneName} />
        ) : (
          <p className="text-pretty text-body leading-relaxed text-ink">{displayValue}</p>
        )}
      </div>
      {hint && <p className="px-2 pb-1 text-footnote leading-relaxed text-ink-muted">{hint}</p>}
    </Card>
  );
}
