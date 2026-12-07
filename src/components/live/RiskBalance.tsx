"use client";

import { motion } from "motion/react";
import { Figure } from "@/components/ui/Figure";
import { formatZar } from "@/lib/engine/money";
import { spring } from "@/lib/motion";

export interface RiskSide {
  label: string;
  amountZar: number;
  note?: string;
}

const BAR = "block h-full rounded-full";

function CompareRow({
  side,
  widthPct,
  tone,
}: {
  side: RiskSide;
  widthPct: number;
  tone: "accent" | "warn";
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-[8.25rem] shrink-0 text-caption text-ink-muted">{side.label}</span>
      <span aria-hidden className="relative h-2 flex-1 overflow-hidden rounded-full bg-line/60">
        <motion.span
          initial={{ width: 0 }}
          animate={{ width: `${widthPct}%` }}
          transition={spring.gentle}
          className={`${BAR} ${tone === "accent" ? "bg-accent-fill" : "bg-warn/80"}`}
        />
      </span>
      <span className="w-16 shrink-0 text-right">
        <Figure value={formatZar(side.amountZar)} size="caption" className="justify-end text-ink" />
      </span>
    </div>
  );
}

/**
 * The live premium-versus-risk balance. Split mode is a true composition: the two
 * amounts add up to the annual cost of care or the total repayable. Compare mode is a
 * relative comparison only, for figures such as a premium and a per-claim excess that
 * must never be presented as a yearly total.
 */
export function RiskBalance({
  title = "The balance",
  left,
  right,
  mode = "split",
  caption,
}: {
  title?: string;
  left: RiskSide;
  right: RiskSide;
  mode?: "split" | "compare";
  caption: string;
}) {
  const total = left.amountZar + right.amountZar;
  const leftPct = total > 0 ? Math.round((left.amountZar / total) * 100) : 50;
  const rightPct = 100 - leftPct;
  const max = Math.max(left.amountZar, right.amountZar, 1);

  return (
    <section
      aria-label={title}
      className="card-specular rounded-card border border-line bg-surface p-4"
    >
      <p className="text-caption font-medium text-ink-subtle">{title}</p>

      {mode === "split" ? (
        <>
          <div className="mt-2.5 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-caption text-ink-muted">{left.label}</p>
              <Figure value={formatZar(left.amountZar)} size="row" tone="ink" className="mt-0.5" />
            </div>
            <div className="min-w-0 text-right">
              <p className="text-caption text-ink-muted">{right.label}</p>
              <Figure value={formatZar(right.amountZar)} size="row" tone="warn" className="mt-0.5" />
            </div>
          </div>

          <div
            aria-hidden
            className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-line/60"
          >
            <motion.span
              initial={{ width: 0 }}
              animate={{ width: `${leftPct}%` }}
              transition={spring.gentle}
              className={`${BAR} bg-accent-fill`}
            />
            <motion.span
              initial={{ width: 0 }}
              animate={{ width: `${rightPct}%` }}
              transition={spring.gentle}
              className={`${BAR} bg-warn/80`}
            />
          </div>

          <div className="mt-1.5 flex items-center justify-between text-caption tabular-nums text-ink-subtle">
            <span>{leftPct}% of the total</span>
            <span>{rightPct}% of the total</span>
          </div>
        </>
      ) : (
        <div className="mt-3 flex flex-col gap-2.5">
          <CompareRow
            side={left}
            widthPct={(left.amountZar / max) * 100}
            tone="accent"
          />
          <CompareRow
            side={right}
            widthPct={(right.amountZar / max) * 100}
            tone="warn"
          />
        </div>
      )}

      <p className="mt-3 text-caption leading-relaxed text-ink-subtle">{caption}</p>
    </section>
  );
}
