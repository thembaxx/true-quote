import type { ReactNode } from "react";

/**
 * The what-if controls: three sliders and a one-line summary of the selected
 * option, in the same surface as the answer. No sticky rail; the pinned
 * verdict keeps the headline in view.
 */
export function WhatIfControls({
  summary,
  children,
}: {
  summary?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-input border border-line bg-canvas-deep/40 p-3.5">
      {summary && (
        <div className="border-b border-line pb-2.5 text-caption leading-relaxed text-ink-muted">
          {summary}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">{children}</div>
    </div>
  );
}
