"use client";

import type { ReactNode } from "react";
import { ArrowCounterClockwise } from "@phosphor-icons/react";

/**
 * The what-if controls: the sliders and a one-line summary of the selected
 * option, in the same surface as the answer. No sticky rail; the pinned
 * verdict keeps the headline in view.
 */
export function WhatIfControls({
  summary,
  onReset,
  resetLabel = "Reset",
  children,
}: {
  summary?: ReactNode;
  /** Restores the sliders to the values the turn was priced with. */
  onReset?: () => void;
  resetLabel?: string;
  children: ReactNode;
}) {
  return (
    <div className="squircle flex flex-col gap-4 rounded-row border border-line/60 bg-shell p-4 shadow-link-widget sm:p-5">
      {(summary || onReset) && (
        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          {summary && <div className="min-w-0 text-caption text-ink-muted">{summary}</div>}
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 self-start rounded-control px-1.5 text-caption font-medium text-ink-muted transition-[color,transform] duration-micro ease-ui active:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ArrowCounterClockwise aria-hidden className="size-3.5" />
              {resetLabel}
            </button>
          )}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">{children}</div>
    </div>
  );
}
