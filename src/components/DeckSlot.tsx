"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { spring } from "@/lib/motion";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * The slot the comparison deck lands in. The skeleton placeholder and the
 * real deck stack in one measured slot: the slot's height springs from the
 * placeholder's height to the deck's height as the deck arrives (and follows
 * it as streamed cards grow), instead of the old swap that unmounted the
 * skeleton in the same commit the deck mounted and shoved everything below
 * by the difference. The placeholder fades out over the deck and leaves the
 * accessibility tree; reduced motion renders at natural height, instantly.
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
  const reduce = useReducedMotion();
  const skeletonRef = useRef<HTMLDivElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const [skeletonHeight, setSkeletonHeight] = useState(0);
  const [deckHeight, setDeckHeight] = useState(0);
  // `false` is not a deck: the caller passes `showDeck && ...`, so a pending
  // turn hands down boolean false, and `false != null` read as "deck present"
  // kept the skeleton faded out and aria-hidden through the whole wait.
  const hasDeck = Boolean(children);

  useIsomorphicLayoutEffect(() => {
    const measure = () => {
      const skeletonEl = skeletonRef.current;
      if (skeletonEl && skeleton) {
        const next = skeletonEl.offsetHeight;
        setSkeletonHeight((prev) => (Math.abs(prev - next) > 1 ? next : prev));
      }
      const deckEl = deckRef.current;
      if (deckEl) {
        const next = deckEl.offsetHeight;
        setDeckHeight((prev) => (Math.abs(prev - next) > 1 ? next : prev));
      }
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    if (skeletonRef.current) observer.observe(skeletonRef.current);
    if (deckRef.current) observer.observe(deckRef.current);
    return () => observer.disconnect();
  }, [skeleton, children]);

  const height = reduce
    ? "auto"
    : hasDeck
      ? deckHeight || skeletonHeight || "auto"
      : skeletonHeight || "auto";

  return (
    <motion.div
      initial={false}
      animate={{ height }}
      transition={spring.gentle}
      className="relative overflow-hidden"
    >
      <div className="grid">
        {skeleton && (
          <div
            ref={skeletonRef}
            aria-hidden={hasDeck}
            inert={hasDeck}
            style={{ opacity: hasDeck ? 0 : 1, pointerEvents: hasDeck ? "none" : "auto" }}
            className="[grid-area:1/1] self-start transition-opacity duration-short ease-strong-out"
          >
            {skeleton}
          </div>
        )}
        {hasDeck && (
          <div ref={deckRef} className="[grid-area:1/1] self-start">
            {children}
          </div>
        )}
      </div>
    </motion.div>
  );
}
