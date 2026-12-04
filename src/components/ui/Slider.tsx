"use client";

import { useId } from "react";

/** Native range input with a visible value, styled as one thin track with a single accent thumb. */
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format = (v) => String(v),
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: string;
}) {
  const id = useId();
  const text = format(value);
  const span = Math.max(max - min, 1);
  const filled = Math.min(Math.max((value - min) / span, 0), 1) * 100;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13px] text-ink-muted">
          {label}
        </label>
        <output htmlFor={id} className="text-sm font-semibold tabular-nums text-ink">
          {text}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-valuetext={text}
        style={{
          background: `linear-gradient(to right, var(--color-accent) ${filled}%, var(--color-line) ${filled}%) no-repeat center / 100% 6px`,
        }}
        className="range-control"
      />
      {hint && <p className="text-xs leading-relaxed text-ink-subtle">{hint}</p>}
    </div>
  );
}
