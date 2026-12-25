"use client";

import type { ReactNode } from "react";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { duration, ease, spring } from "@/lib/motion";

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
  const reduce = useAppReducedMotion();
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
              filter: hasDeck && !reduce ? "blur(4px)" : "blur(0px)",
              transform: hasDeck && !reduce ? "scale(0.992)" : "scale(1)",
            }}
            className="[grid-area:1/1] self-start transition-[opacity,filter,transform] duration-short ease-strong-out"
          >
            {skeleton}
          </div>
        )}
        {hasDeck && (
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 6, scale: 0.995 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={
              reduce
                ? { duration: 0 }
                : { opacity: { duration: duration.short, ease: ease.out }, ...spring.gentle }
            }
            className="[grid-area:1/1] self-start"
          >
            {children}
          </motion.div>
        )}
      </div>
    </div>
  );
}
