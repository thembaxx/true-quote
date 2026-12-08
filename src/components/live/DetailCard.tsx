"use client";

import type { ReactNode } from "react";
import { Callout } from "@/components/ui/Callout";
import { Figure } from "@/components/ui/Figure";

/**
 * The white shell a selected option's catch and detail rows sit in. On the
 * grey desk page the inset wells need the shell around them to read as
 * wells; in the what-if sheet the border and shadow keep the shell lifted
 * off the white sheet. One shell for every live panel.
 */
export function SelectedDetailShell({ children }: { children: ReactNode }) {
  return (
    <div className="squircle flex flex-col gap-3 rounded-sheet border border-line/60 bg-shell p-3 shadow-link-widget">
      {children}
    </div>
  );
}

export interface DetailRow {
  label: string;
  value: string;
  /** Renders the value in the warn tone (excess, co-payment, cost of credit). */
  warn?: boolean;
  hint?: string;
}

/**
 * The selected option's material terms, as an inset card of label/value rows
 * — the same packet grammar as the quote cards and detail drawer. Every
 * live panel (medical, insurance, credit) shows its selected option through
 * this one card, so a catch or an excess can never be lock-only fine print.
 */
export function DetailCard({ rows }: { rows: DetailRow[] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="flex flex-col divide-y divide-line/70 rounded-row bg-inset px-4 py-1.5">
      {rows.map((row) => (
        <div key={row.label} className="flex flex-col gap-0.5 py-2.5">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-footnote text-ink-muted">{row.label}</dt>
            <dd>
              {row.value.length > 24 ? (
                <span className="block max-w-[30ch] text-right text-callout font-semibold leading-snug text-ink">
                  {row.value}
                </span>
              ) : (
                <Figure
                  value={row.value}
                  size="row"
                  tone={row.warn ? "warn" : "ink"}
                  className="justify-end"
                />
              )}
            </dd>
          </div>
          {row.hint && <p className="text-caption leading-relaxed text-ink-subtle">{row.hint}</p>}
        </div>
      ))}
    </dl>
  );
}

/** The selected option's catch, shown before anything can be shortlisted. */
export function CatchCard({ text }: { text?: string }) {
  if (!text) return null;
  return <Callout tone="catch">{text}</Callout>;
}
