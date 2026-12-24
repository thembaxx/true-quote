"use client";

/**
 * Proportional unit-grid primitive modeled on openblocks-ui's `Units`:
 * represents bounded counts (waiting-period months, GP visits, remaining loan
 * terms, or benchmark shares) without shipping a charting library.
 *
 * Uses prime-aware balanced columns and exposes a single concise `role="img"`
 * label to assistive technology.
 */
export function Units({
  label,
  value,
  max,
  baseline = 0,
  cols,
  unit,
  note,
}: {
  label: string;
  value: number;
  max: number;
  baseline?: number;
  cols?: number;
  unit?: string;
  note?: string;
}) {
  const count = Math.round(Math.min(120, Math.max(1, Number.isFinite(max) ? max : 1)));
  const used = Math.round(Math.min(count, Math.max(0, Number.isFinite(value) ? value : 0)));
  const base = Math.round(Math.min(used, Math.max(0, Number.isFinite(baseline) ? baseline : 0)));
  const columnCount = cols
    ? Math.min(24, Math.max(1, Math.round(cols)))
    : count <= 16
      ? count
      : ([12, 10, 9, 8, 7, 6].find((k) => count % k === 0) ?? Math.min(12, Math.ceil(count / 2)));

  const summary = `${label}: ${used} of ${count}${unit ? ` ${unit}` : ""}`;

  return (
    <figure className="flex flex-col gap-2" data-units="">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-callout">
        <span className="font-medium text-ink">{label}</span>
        <span className="tabular-nums text-ink-muted">
          {used} / {count}
          {unit ? ` ${unit}` : ""}
        </span>
      </div>
      <div
        role="img"
        aria-label={summary}
        className="grid gap-1"
        style={{ gridTemplateColumns: `repeat(${columnCount}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: count }, (_, index) => {
          const tone =
            index >= used ? "bg-inset" : index < base ? "bg-catch/80" : "bg-ink";
          return (
            <span
              key={index}
              aria-hidden
              data-fill={index >= used ? "empty" : index < base ? "baseline" : "active"}
              className={`h-2.5 rounded-[2px] ${tone}`}
            />
          );
        })}
      </div>
      {note && <figcaption className="text-callout text-ink-muted">{note}</figcaption>}
    </figure>
  );
}
