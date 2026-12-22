"use client";

import { useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { formatZar as money, type BalancePoint } from "@/lib/engine/money";
import { spring } from "@/lib/motion";
import { useAppReducedMotion } from "./motion/primitives";

export function BalanceChart({
  points,
  month,
  onMonth,
}: {
  points: BalancePoint[];
  month?: number;
  onMonth?: (value: number) => void;
}) {
  const [selected, setSelected] = useState(0);
  const reduceMotion = useAppReducedMotion();
  const last = points.length - 1;
  if (last < 1 || points[0].balanceZar <= 0) return null;
  const months = points.map((point) => Number(point.label.replace("Month ", "")));
  if (!months[last] || months.some((n) => !Number.isFinite(n))) return null;

  const index =
    month === undefined
      ? Math.min(selected, last)
      : months.reduce(
          (best, m, i) => (Math.abs(m - month) < Math.abs(months[best] - month) ? i : best),
          0,
        );

  function setIndex(i: number) {
    setSelected(i);
    onMonth?.(months[i]);
  }

  const startBalance = points[0].balanceZar;
  const currentBalance = points[index].balanceZar;
  const paidPct = Math.min(
    100,
    Math.max(0, Math.round(((startBalance - currentBalance) / startBalance) * 100)),
  );
  const midpoint = Math.round(last / 2);

  const positions = points.map((p, i) => ({
    x: 6 + (288 * months[i]) / months[last],
    y: 6 + 78 * (1 - p.balanceZar / startBalance),
  }));
  const linePath = positions
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(" ");
  const areaPath = `M6 84 ${positions.map((p) => `L${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" ")} L294 84 Z`;
  const current = positions[index];

  function scrub(node: HTMLDivElement, clientX: number) {
    const rect = node.getBoundingClientRect();
    const x = ((clientX - rect.left) * 300) / rect.width;
    setIndex(
      positions.reduce(
        (closest, p, i) => (Math.abs(x - p.x) < Math.abs(x - positions[closest].x) ? i : closest),
        0,
      ),
    );
  }

  const curveTransition = reduceMotion ? { duration: 0 } : spring.gentle;
  const markerTransition = reduceMotion ? { duration: 0 } : spring.snappy;

  return (
    <div className="grid gap-1.5 border-y border-line py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-ink">Balance left</span>
        <div className="flex items-center">
          <button
            type="button"
            className="grid size-11 place-items-center rounded-full text-ink disabled:text-ink-muted focus-visible:outline-2 focus-visible:outline-accent"
            aria-label="Previous balance"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
          >
            <CaretLeft aria-hidden weight="bold" />
          </button>
          <span className="min-w-20 text-center tabular-nums text-callout text-ink-muted">
            {points[index].label}
          </span>
          <button
            type="button"
            className="grid size-11 place-items-center rounded-full text-ink disabled:text-ink-muted focus-visible:outline-2 focus-visible:outline-accent"
            aria-label="Next balance"
            disabled={index === last}
            onClick={() => setIndex(index + 1)}
          >
            <CaretRight aria-hidden weight="bold" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <motion.strong
          key={`${index}-${currentBalance}`}
          role="status"
          initial={reduceMotion ? false : { opacity: 0.65, y: 2 }}
          animate={{ opacity: 1, y: 0 }}
          transition={markerTransition}
          className="figure text-xl font-semibold tabular-nums text-ink"
        >
          <span className="sr-only">{points[index].label} </span>
          {money(currentBalance)}
        </motion.strong>
        <span className="text-caption tabular-nums text-ink-muted">
          {paidPct}% paid down
        </span>
      </div>

      <div
        role="slider"
        aria-label="Loan balance over time"
        tabIndex={0}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={index}
        aria-valuetext={points[index].label + ", " + money(currentBalance)}
        className="touch-pan-y cursor-crosshair rounded-control focus-visible:outline-2 focus-visible:outline-accent"
        onPointerDown={(e) => {
          if (e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId);
            scrub(e.currentTarget, e.clientX);
          }
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e.currentTarget, e.clientX);
        }}
        onKeyDown={(e) => {
          const moves: Record<string, number> = {
            ArrowRight: index + 1,
            ArrowUp: index + 1,
            ArrowLeft: index - 1,
            ArrowDown: index - 1,
            Home: 0,
            End: last,
          };
          if (Object.hasOwn(moves, e.key)) {
            e.preventDefault();
            setIndex(Math.max(0, Math.min(last, moves[e.key])));
          }
        }}
      >
        <svg aria-hidden viewBox="0 0 300 90" className="w-full text-ink">
          <motion.path
            d={areaPath}
            initial={false}
            animate={{ d: areaPath }}
            transition={curveTransition}
            fill="currentColor"
            opacity=".09"
          />
          {[6, 45, 84].map((y) => (
            <path
              key={y}
              d={`M6 ${y}H294`}
              stroke="currentColor"
              strokeDasharray="2 5"
              opacity=".25"
            />
          ))}
          <motion.path
            d={linePath}
            initial={false}
            animate={{ d: linePath }}
            transition={curveTransition}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <motion.line
            x1={current.x}
            x2={current.x}
            y1="4"
            y2="84"
            initial={false}
            animate={{ x1: current.x, x2: current.x }}
            transition={markerTransition}
            stroke="currentColor"
            opacity=".35"
          />
          {positions.map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={i === index ? 4 : 1.75}
              fill="currentColor"
              opacity={i === index ? 0.45 : 0.6}
            />
          ))}
          <motion.circle
            cx={current.x}
            cy={current.y}
            r="5"
            initial={false}
            animate={{ cx: current.x, cy: current.y }}
            transition={markerTransition}
            fill="currentColor"
          />
          <motion.circle
            cx={current.x}
            cy={current.y}
            r="2"
            initial={false}
            animate={{ cx: current.x, cy: current.y }}
            transition={markerTransition}
            className="fill-shell"
          />
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-caption text-ink-muted">
        <span>{points[0].label}</span>
        {last >= 2 && (
          <div role="group" aria-label="Jump to milestone" className="flex items-center gap-1">
            {[
              { label: "Start", idx: 0 },
              { label: "Halfway", idx: midpoint },
              { label: "End", idx: last },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                aria-pressed={index === item.idx}
                onClick={() => setIndex(item.idx)}
                className={`min-h-11 rounded-full px-3 text-caption font-medium transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                  index === item.idx
                    ? "bg-ink text-canvas"
                    : "text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
        <span>{points[last].label}</span>
      </div>
    </div>
  );
}
