"use client";

import { ArrowUpRight } from "@phosphor-icons/react";
import { Card } from "@/components/ui/Card";
import { Figure } from "@/components/ui/Figure";
import { Pill } from "@/components/ui/Pill";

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
    <Card as="article" className="flex h-full flex-col gap-2 p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-micro uppercase text-ink-subtle">{label}</p>
        {tone !== "neutral" && (
          <Pill tone={tone === "emerald" ? "verify" : "catch"}>
            {tone === "emerald" ? "Checked" : "Watch"}
          </Pill>
        )}
      </div>
      <Figure value={value} size="figure" tone={toneName} />
      {hint && (
        <p className="mt-auto flex items-start gap-1.5 text-footnote leading-relaxed text-ink-muted">
          <ArrowUpRight aria-hidden className="mt-0.5 size-3.5 shrink-0 text-ink-subtle" />
          {hint}
        </p>
      )}
    </Card>
  );
}
