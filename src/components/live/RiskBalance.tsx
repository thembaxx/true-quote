"use client";

import { motion } from "motion/react";
import { formatZar } from "@/lib/engine/money";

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
          transition={{ type: "spring", stiffness: 180, damping: 26 }}
          className={`${BAR} ${tone === "accent" ? "bg-accent" : "bg-warn/75"}`}
        />
      </span>
      <span className="figure w-16 shrink-0 text-right text-caption text-ink">
        {formatZar(side.amountZar)}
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
      className="rounded-[1.1rem] border border-line/80 bg-surface/70 p-3.5"
    >
      <p className="eyebrow text-ink-subtle">{title}</p>

      {mode === "split" ? (
        <>
          <div className="mt-2 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="text-caption text-ink-muted">{left.label}</p>
              <p className="figure mt-0.5 text-[1.15rem] text-ink">{formatZar(left.amountZar)}</p>
            </div>
            <div className="min-w-0 text-right">
              <p className="text-caption text-ink-muted">{right.label}</p>
              <p className="figure mt-0.5 text-[1.15rem] text-warn">{formatZar(right.amountZar)}</p>
            </div>
          </div>

          <div
            aria-hidden
            className="mt-2.5 flex h-2.5 overflow-hidden rounded-full bg-line/60"
          >
            <motion.span
              initial={{ width: 0 }}
              animate={{ width: `${leftPct}%` }}
              transition={{ type: "spring", stiffness: 180, damping: 26 }}
              className={`${BAR} bg-accent`}
            />
            <motion.span
              initial={{ width: 0 }}
              animate={{ width: `${rightPct}%` }}
              transition={{ type: "spring", stiffness: 180, damping: 26 }}
              className={`${BAR} bg-warn/75`}
            />
          </div>

          <div className="mt-1 flex items-center justify-between text-caption text-ink-subtle">
            <span>{leftPct}% of the total</span>
            <span>{rightPct}% of the total</span>
          </div>
        </>
      ) : (
        <div className="mt-2.5 flex flex-col gap-2">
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

      <p className="mt-2.5 text-caption leading-relaxed text-ink-subtle">{caption}</p>
    </section>
  );
}
