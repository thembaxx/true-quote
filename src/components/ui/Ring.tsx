"use client";

/**
 * Compact SVG progress ring modeled on openblocks-ui's `Ring`:
 * uses `pathLength={100}` so ratios stay exact with minimal markup and zero
 * animation overhead when resting or reduced motion is enabled.
 */
export function Ring({
  label,
  value,
  max,
  unit,
  tone = "accent",
  note,
}: {
  label: string;
  value: number;
  max: number;
  unit?: string;
  tone?: "accent" | "catch" | "verify";
  note?: string;
}) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 1;
  const safeVal = Number.isFinite(value) ? Math.max(0, value) : 0;
  const ratio = Math.min(1, safeVal / safeMax);
  const pct = Math.round(ratio * 100);
  const strokeClass =
    tone === "catch" ? "stroke-catch" : tone === "verify" ? "stroke-verify" : "stroke-accent";

  return (
    <figure className="flex items-center gap-3" data-ring="">
      <svg
        width="56"
        height="56"
        viewBox="0 0 56 56"
        role="img"
        aria-label={`${label}: ${pct}%${unit ? ` (${Math.round(safeVal)} / ${Math.round(safeMax)} ${unit})` : ""}`}
        className="shrink-0"
      >
        <circle cx={28} cy={28} r={23} fill="none" strokeWidth={5} className="stroke-line" />
        <circle
          cx={28}
          cy={28}
          r={23}
          fill="none"
          strokeWidth={5}
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray={`${Math.max(0, ratio * 100)} 100`}
          transform="rotate(-90 28 28)"
          className={strokeClass}
        />
      </svg>
      <figcaption className="min-w-0">
        <p className="text-callout font-semibold text-ink">{label}</p>
        <p className="text-title-3 font-semibold tabular-nums text-ink">{pct}%</p>
        {note && <p className="text-callout text-ink-muted">{note}</p>}
      </figcaption>
    </figure>
  );
}
