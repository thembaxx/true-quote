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
  const positions = points.map((p, i) => ({
    x: 6 + (288 * months[i]) / months[last],
    y: 6 + 78 * (1 - p.balanceZar / points[0].balanceZar),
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
    <div className="grid gap-1 border-y border-line py-2">
      <div className="flex flex-wrap items-center justify-between">
        <span className="font-medium">Balance left</span>
        <div className="flex items-center">
          <button
            type="button"
            className="grid size-11 place-items-center text-accent disabled:text-ink-muted"
            aria-label="Previous balance"
            disabled={index === 0}
            onClick={() => setIndex(index - 1)}
          >
            <CaretLeft aria-hidden weight="bold" />
          </button>
          <span className="tabular-nums">{points[index].label}</span>
          <button
            type="button"
            className="grid size-11 place-items-center text-accent disabled:text-ink-muted"
            aria-label="Next balance"
            disabled={index === last}
            onClick={() => setIndex(index + 1)}
          >
            <CaretRight aria-hidden weight="bold" />
          </button>
        </div>
      </div>
      <motion.strong
        key={`${index}-${points[index].balanceZar}`}
        role="status"
        initial={reduceMotion ? false : { opacity: 0.65, y: 2 }}
        animate={{ opacity: 1, y: 0 }}
        transition={markerTransition}
        className="figure text-xl font-semibold text-accent tabular-nums"
      >
        <span className="sr-only">{points[index].label} </span>
        {money(points[index].balanceZar)}
      </motion.strong>
      <div
        role="slider"
        aria-label="Loan balance over time"
        tabIndex={0}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={index}
        aria-valuetext={points[index].label + ", " + money(points[index].balanceZar)}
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
        <svg aria-hidden viewBox="0 0 300 90" className="w-full text-accent">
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
      <div className="flex justify-between text-ink-muted">
        <span>{points[0].label}</span>
        <span>{points[last].label}</span>
      </div>
    </div>
  );
}
