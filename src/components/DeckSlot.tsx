"use client";

import type { ReactNode } from "react";
/**
 * The slot the comparison deck lands in. The skeleton placeholder and the
 * real deck stack in one grid cell: the placeholder fades out over the deck
 * and leaves the accessibility tree. No height is animated — the cell takes
 * the natural height of its tallest content, so streamed cards grow it 1:1
 * instead of a spring chasing layout every frame while tokens stream.
 */
export function DeckSlot({
  skeleton,
  children,
}: {
  /** Placeholder shown until the deck can render; null when none is needed. */
  skeleton: ReactNode;
  /** The deck itself; null while only the placeholder (or nothing) shows. */
  children: ReactNode;
}) {
  // `false` is not a deck: the caller passes `showDeck && ...`, so a pending
  // turn hands down boolean false, and `false != null` read as "deck present"
  // kept the skeleton faded out and aria-hidden through the whole wait.
  const hasDeck = Boolean(children);

  if (!skeleton && !hasDeck) return null;
  return (
    <div className="relative">
      <div className="grid grid-cols-1">
        {skeleton && (
          <div
            aria-hidden={hasDeck}
            inert={hasDeck}
            style={{
              opacity: hasDeck ? 0 : 1,
              pointerEvents: hasDeck ? "none" : "auto",
            }}
            className="[grid-area:1/1] self-start transition-opacity duration-short ease-strong-out"
          >
            {skeleton}
          </div>
        )}
        {hasDeck && <div className="[grid-area:1/1] min-w-0 self-start">{children}</div>}
      </div>
    </div>
  );
}
