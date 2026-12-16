"use client";
import { useState } from "react";
import { metricValue, sharedMetrics } from "@/lib/decision-lab";
import type { InlineOffer } from "@/lib/inline-result";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { useReading } from "./ReadingPreferences";
import { useWorkingLimit } from "./WorkingArea";
const button = "min-h-11 text-left font-medium text-accent";
export default function TradeOff({
  offers,
  scope,
  prioritise,
}: {
  offers: InlineOffer[];
  scope?: string;
  prioritise: (keys: string[]) => void;
}) {
  const metrics = sharedMetrics(offers).filter((m) => m.key !== "monthlyZar");
  const [axis, choose] = useState(
    metrics.find((m) => ["totalRepayableZar", "excessZar", "annualTotalZar"].includes(m.key))
      ?.key ?? metrics[0]?.key,
  );
  const [index, pick] = useState(0);
  const { lite } = useReading();
  const work = useWorkingLimit(scope);
  const field = metrics.find((m) => m.key === axis);
  if (!field) return null;
  const points = offers.map((o) => ({
    o,
    x: toCents(o.monthlyZar),
    y: toCents(metricValue(o, field.key)!),
  }));
  const selected = points[index] ?? points[0];
  const better = points.find(
    (p) => p.x <= selected.x && p.y <= selected.y && (p.x < selected.x || p.y < selected.y),
  );
  const maxX = Math.max(1, ...points.map((p) => p.x)),
    maxY = Math.max(1, ...points.map((p) => p.y));
  const pos = (n: number, max: number) => Math.round((n / max) * 1000) / 10;
  const render = (n: number) => formatZar(toZar(n));
  return (
    <details className="border-y border-line py-1">
      <summary className={button}>Explore trade-offs</summary>
      <p className="text-catch">
        Lower amounts can mean different restrictions. Compare the terms before deciding.
      </p>
      <label className="block">
        Compare monthly payment with
        <select
          className="block min-h-11 w-full rounded-input border border-line-strong bg-shell px-2"
          value={field.key}
          onChange={(e) => choose(e.target.value)}
        >
          {metrics.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      {!lite && (
        <figure className="my-3">
          <figcaption>
            {field.label} ↑ · up to {render(maxY)}
          </figcaption>
          <div className="relative mx-6 my-6 h-44 border-b border-l border-line-strong bg-inset">
            {work.limit && toCents(Number(work.limit)) <= maxX && (
              <span
                className="absolute inset-y-0 border-l-2 border-dashed border-catch"
                style={{ left: pos(toCents(Number(work.limit)), maxX) + "%" }}
              />
            )}
            {points.map((p, i) => (
              <button
                type="button"
                key={p.o.productId}
                aria-label={"Explore " + p.o.provider + " " + p.o.name}
                aria-pressed={i === index}
                className="absolute grid size-11 -translate-x-1/2 translate-y-1/2 place-items-center rounded-full focus-visible:z-20 motion-safe:transition-[left,bottom]"
                style={{
                  left: pos(p.x, maxX) + "%",
                  bottom: pos(p.y, maxY) + "%",
                  zIndex: i === index ? 3 : 1,
                }}
                onClick={() => pick(i)}
              >
                <span
                  className={
                    "grid size-7 place-items-center rounded-full border border-line-strong font-semibold " +
                    (i === index ? "bg-accent-fill text-on-accent" : "bg-shell")
                  }
                >
                  {i + 1}
                </span>
              </button>
            ))}
          </div>
          <p>Monthly payment → · up to {render(maxX)}</p>
          <p className="text-ink-muted">
            Both axes start at zero. Overlapping points are listed below.
            {work.limit && toCents(Number(work.limit)) <= maxX
              ? " The dashed line marks your limit."
              : ""}
          </p>
        </figure>
      )}
      {points.map((p, i) => (
        <button
          type="button"
          key={p.o.productId}
          onClick={() => pick(i)}
          aria-pressed={index === i}
          className="block w-full border-t border-line py-2 text-left aria-pressed:bg-inset"
        >
          <strong>
            {i + 1} · {p.o.provider} · {p.o.name}
          </strong>
          <span className="block text-catch">{p.o.finePrintCatch}</span>
          <span className="tabular-nums">
            {render(p.x)} monthly · {render(p.y)} {field.label.toLowerCase()}
          </span>
        </button>
      ))}
      <p role="status" className="my-2">
        {better
          ? better.o.name +
            " is no higher on either amount and lower on at least one. Check the restrictions on both."
          : "No alternative beats " +
            selected.o.name +
            " on one of these amounts without costing more on the other."}
      </p>
      <button
        type="button"
        className={button}
        onClick={() => prioritise([field.key, "monthlyZar"])}
      >
        Rank by {field.label.toLowerCase()}
      </button>
    </details>
  );
}
