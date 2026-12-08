import type { ReactNode } from "react";

/**
 * Link-style row atom (docs/research/link-by-stripe/03-ios-app-surfaces.md):
 * a 48px provider tile, a two-line text block and a right-aligned tabular
 * figure. One deliberate inversion of Link's grammar — the catch is line
 * one, in ink semibold, before the product name (AGENTS.md: lead with the
 * catch). Figures arrive pre-formatted by the caller/engine; this
 * component never computes or embellishes a number.
 */
export function QuoteRow({
  tile,
  tileClassName = "",
  catchLine,
  title,
  amountLabel,
  amountSuffix,
  warning = false,
}: {
  /** 48px tile content (initials or icon), drawn by the caller. */
  tile: ReactNode;
  tileClassName?: string;
  /** The fine-print catch, first line. Short enough to scan, never hidden. */
  catchLine: string;
  /** Product identity line, second line. */
  title: string;
  amountLabel: string;
  amountSuffix?: string;
  /** Renders the title line as a warning (e.g. a closing renewal date). */
  warning?: boolean;
}) {
  return (
    <div className="flex items-center gap-3.5 px-4 py-3.5">
      <span
        aria-hidden
        className={`grid size-12 shrink-0 place-items-center rounded-card-sm text-[15px] font-semibold tracking-[-0.02em] ${tileClassName}`}
      >
        {tile}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-callout font-semibold leading-snug text-ink">{catchLine}</span>
        <span
          className={`block text-callout leading-snug ${warning ? "font-medium text-warn" : "text-ink-muted"}`}
        >
          {title}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span className="figure text-figure-row text-ink">{amountLabel}</span>
        {amountSuffix ? (
          <span className="text-caption leading-tight text-ink-subtle">{amountSuffix}</span>
        ) : null}
      </span>
    </div>
  );
}
