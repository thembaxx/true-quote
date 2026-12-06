"use client";

import { useId } from "react";

/**
 * Native range input, styled as one thin track with an accent thumb (the
 * track CSS lives in globals.css under .range-control). Keyboard, touch and
 * assistive behaviour stay native; the value renders above in mono.
 */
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

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-col gap-0.5">
        <label
          htmlFor={id}
          className="font-mono text-[11px] uppercase leading-tight tracking-[0.1em] text-ink-subtle"
        >
          {label}
        </label>
        <output htmlFor={id} className="figure text-[1.125rem] font-semibold leading-tight text-ink">
          {text}
        </output>
      </div>
      <div className="relative flex h-11 items-center">
        <span aria-hidden className="absolute inset-x-0 h-1.5 overflow-hidden rounded-full bg-line/70">
          <span
            className="block h-full rounded-full bg-accent-fill transition-[width] duration-short ease-ui"
            style={{ width: `${Math.min(Math.max(((value - min) / Math.max(max - min, 1)) * 100, 0), 100)}%` }}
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
        <p id={hintId} className="text-footnote text-ink-subtle">
          {hint}
        </p>
      )}
    </div>
  );
}