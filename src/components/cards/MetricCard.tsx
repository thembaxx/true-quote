"use client";

import { SealCheck, WarningCircle } from "@phosphor-icons/react";
import { Card } from "@/components/ui/Card";
import { Figure } from "@/components/ui/Figure";

const TONE = {
  emerald: "verify",
  amber: "warn",
  neutral: "ink",
} as const;

/** A single headline figure with its label and hint. Colour never carries meaning alone. */
export function MetricCard({
  label,
  value,
  hint,
  tone = "neutral",
  variant = "card",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "emerald" | "amber" | "neutral";
  variant?: "card" | "row";
}) {
  const toneName = TONE[tone];
  const isFigure = value.length <= 48 && !/[.!?]\s/.test(value);

  if (variant === "row") {
    return (
      <div className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 last:border-0">
        <span className="text-footnote text-ink-muted">{label}</span>
        {isFigure ? (
          <Figure value={value} size="row" tone={toneName} />
        ) : (
          <span className="max-w-[34ch] text-right text-footnote leading-snug text-ink">{value}</span>
        )}
      </div>
    );
  }

  return (
    <Card
      as="article"
      className="card-specular flex h-full flex-col gap-3 rounded-card border border-line bg-surface p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-mono text-[11px] uppercase leading-none tracking-[0.12em] text-ink-subtle">
          {label}
        </p>
        {tone !== "neutral" && (
          <span
            className={
              "inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] " +
              (tone === "emerald" ? "text-verify" : "text-warn")
            }
          >
            {tone === "emerald" ? (
              <SealCheck aria-hidden className="size-3.5" weight="fill" />
            ) : (
              <WarningCircle aria-hidden className="size-3.5" weight="fill" />
            )}
            {tone === "emerald" ? "Checked" : "Watch"}
          </span>
        )}
      </div>
      {isFigure ? (
        <Figure value={value} size="figure" tone={toneName} />
      ) : (
        <p className="text-pretty text-body leading-relaxed text-ink">{value}</p>
      )}
      {hint && (
        <p className="mt-auto border-t border-line pt-3 text-footnote leading-relaxed text-ink-muted">
          {hint}
        </p>
      )}
    </Card>
  );
}
