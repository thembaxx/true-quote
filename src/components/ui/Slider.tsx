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
  const hintId = useId();
  const text = format(value);
  const span = Math.max(max - min, 1);
  const filled = Math.min(Math.max((value - min) / span, 0), 1) * 100;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-control text-ink-muted">
          {label}
        </label>
        <output htmlFor={id} className="text-control font-semibold tabular-nums text-ink">
          {text}
        </output>
      </div>
      <div className="relative flex h-11 items-center">
        <span aria-hidden className="absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-line/70">
          <span
            className="block h-full rounded-full bg-accent transition-[width] duration-150 ease-ui"
            style={{ width: `${filled}%` }}
          />
        </span>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          aria-valuetext={text}
          aria-describedby={hint ? hintId : undefined}
          className="range-control relative z-10"
        />
      </div>
      {hint && (
        <p id={hintId} className="text-control text-ink-subtle">
          {hint}
        </p>
      )}
    </div>
  );
}
