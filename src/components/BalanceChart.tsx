"use client";

import { useRef, useState } from "react";
import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { formatZar as money, type BalancePoint } from "@/lib/engine/money";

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
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    left: number;
    width: number;
    horizontal: boolean;
  } | null>(null);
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
    if (i === index) return;
    if (month === undefined) setSelected(i);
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

  function scrub(rect: { left: number; width: number }, clientX: number) {
    const x = ((clientX - rect.left) * 300) / rect.width;
    setIndex(
      positions.reduce(
        (closest, p, i) => (Math.abs(x - p.x) < Math.abs(x - positions[closest].x) ? i : closest),
        0,
      ),
    );
  }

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
        <strong role="status" className="figure text-xl font-semibold tabular-nums text-ink">
          <span className="sr-only">{points[index].label} </span>
          {money(currentBalance)}
        </strong>
        <span className="text-caption tabular-nums text-ink-muted">{paidPct}% paid down</span>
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
          if (e.button !== 0 || !e.isPrimary) return;
          const { left, width } = e.currentTarget.getBoundingClientRect();
          e.currentTarget.setPointerCapture(e.pointerId);
          gesture.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            left,
            width,
            horizontal: false,
          };
        }}
        onPointerMove={(e) => {
          const drag = gesture.current;
          if (!drag || drag.id !== e.pointerId) return;
          // A vertical swipe scrolls the offer without changing the selected month.
          if (!drag.horizontal) {
            const dx = Math.abs(e.clientX - drag.x);
            const dy = Math.abs(e.clientY - drag.y);
            if (Math.max(dx, dy) < 6) return;
            if (dy > dx) {
              gesture.current = null;
              return;
            }
            drag.horizontal = true;
          }
          scrub(drag, e.clientX);
        }}
        onPointerUp={(e) => {
          const drag = gesture.current;
          if (drag?.id !== e.pointerId) return;
          gesture.current = null;
          scrub(drag, e.clientX);
        }}
        onLostPointerCapture={(e) => {
          if (gesture.current?.id === e.pointerId) gesture.current = null;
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
          <path d={areaPath} fill="currentColor" opacity=".09" />
          {[6, 45, 84].map((y) => (
            <path
              key={y}
              d={`M6 ${y}H294`}
              stroke="currentColor"
              strokeDasharray="2 5"
              opacity=".25"
            />
          ))}
          <path
            d={linePath}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinejoin="miter"
            strokeLinecap="square"
          />
          <line x1={current.x} x2={current.x} y1="4" y2="84" stroke="currentColor" opacity=".35" />
          {positions.map((p, i) => (
            <rect key={i} x={p.x - 3} y={p.y - 3} width="6" height="6" fill="currentColor" />
          ))}
          <rect x={current.x - 5} y={current.y - 5} width="10" height="10" fill="currentColor" />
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
