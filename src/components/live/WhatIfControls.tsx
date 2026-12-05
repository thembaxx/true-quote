import type { ReactNode } from "react";

/**
 * The What-If rail. On desktop it pins under the sticky header while the options and
 * the balance scroll, so changing a number never means scrolling back to the top. The
 * summary line keeps the selected plan and its two costs visible while it is pinned.
 * On a phone it stays in normal flow: three stacked sliders would eat the viewport.
 */
export function WhatIfControls({
  summary,
  children,
}: {
  summary?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="md:sticky md:top-[4.0625rem] md:z-10 md:-mx-1 md:rounded-[1rem] md:border md:border-line/70 md:bg-canvas/95 md:px-3 md:py-3 md:shadow-[0_12px_28px_-30px_rgb(22_21_15/0.5)] md:backdrop-blur-sm">
      {summary && (
        <div className="mb-3 border-b border-line/60 pb-2.5 text-caption text-ink-muted">
          {summary}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">{children}</div>
    </div>
  );
}
