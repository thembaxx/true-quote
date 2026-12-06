"use client";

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

  if (variant === "row") {
    return (
      <div className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 last:border-0">
        <span className="text-footnote text-ink-muted">{label}</span>
        <Figure value={value} size="row" tone={toneName} />
      </div>
    );
  }

  return (
    <Card as="article" className="flex h-full flex-col gap-3 rounded-card border border-line bg-surface p-5 sm:p-6">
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
            <span aria-hidden className="size-1 rounded-full bg-current" />
            {tone === "emerald" ? "Checked" : "Watch"}
          </span>
        )}
      </div>
      <Figure value={value} size="figure" tone={toneName} />
      {hint && (
        <p className="mt-auto border-t border-line pt-3 text-footnote leading-relaxed text-ink-muted">
          {hint}
        </p>
      )}
    </Card>
  );
}
