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
    <div className="card-specular flex flex-col gap-4 rounded-card border border-line bg-surface-raised/80 p-4 sm:p-5">
      {summary && (
        <div className="border-b border-line pb-3 text-caption leading-relaxed text-ink-muted">
          {summary}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">{children}</div>
    </div>
  );
}
