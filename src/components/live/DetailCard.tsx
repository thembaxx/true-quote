"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Callout } from "@/components/ui/Callout";
import { Figure } from "@/components/ui/Figure";
import { spring } from "@/lib/motion";

/**
 * The shell a selected option's catch and detail rows sit in. On the
 * canvas-light desk page the white inset wells need the app-grey shell
 * around them to read as wells; in the what-if sheet the border keeps the
 * shell lifted off the sheet surface. One shell for every live panel.
 */
export function SelectedDetailShell({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  // Layout-glide the shell when the selected plan’s catch changes its
  // height; the content itself swaps instantly, so two plans’ fine print
  // never crossfade into each other.
  return (
    <motion.div
      layout={!reduce}
      transition={spring.gentle}
      className="squircle flex flex-col gap-3 rounded-sheet border border-line/60 bg-shell p-4 shadow-link-widget"
    >
      {children}
    </motion.div>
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
 * The selected option's material terms, as label/value rows separated by
 * hairlines — the same typographic grammar as the quote cards. Every
 * live panel (medical, insurance, credit) shows its selected option through
 * this one card, so a catch or an excess can never be lock-only fine print.
 */
export function DetailCard({ rows }: { rows: DetailRow[] }) {
  if (rows.length === 0) return null;
  return (
    <dl className="flex flex-col divide-y divide-line/70">
      {rows.map((row) => (
        <div key={row.label} className="flex flex-col gap-0.5 py-2">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-footnote text-ink-muted">{row.label}</dt>
            <dd>
              {row.value.length > 24 ? (
                <span className="block max-w-[30ch] text-right text-callout font-semibold text-ink">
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
          {row.hint && <p className="text-footnote text-ink-subtle">{row.hint}</p>}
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
