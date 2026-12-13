"use client";

import { Fragment } from "react";
import { motion, useReducedMotion } from "motion/react";
import { STAGGER_MS, duration, ease } from "@/lib/motion";

/**
 * Link manifesto word reveal (docs/research/link-by-stripe/05 §3.4): words
 * fade and rise one after another on mount. The full phrase is the
 * accessible name; the animated words are decorative. Reduced motion
 * renders the plain phrase.
 */
export function WordReveal({ text }: { text: string }) {
  const reduced = useReducedMotion();
  const words = text.split(" ");
  if (reduced) return <>{text}</>;
  return (
    <>
      <span className="sr-only">{text}</span>
      <motion.span
        aria-hidden
        initial="hidden"
        animate="visible"
        variants={{
          visible: { transition: { staggerChildren: STAGGER_MS / 1000, delayChildren: 0.05 } },
        }}
        className="inline"
      >
        {words.map((word, i) => (
          // The space is a sibling text node, not trailing text inside the
          // inline-block: trailing space at the end of an inline-block is
          // collapsed away, which ran the words together ("Whatarew…").
          <Fragment key={`${word}-${i}`}>
            <motion.span
              variants={{
                hidden: { opacity: 0, y: 8 },
                visible: {
                  opacity: 1,
                  y: 0,
                  transition: { duration: duration.short, ease: ease.out },
                },
              }}
              className="inline-block"
            >
              {word}
            </motion.span>
            {i < words.length - 1 ? " " : null}
          </Fragment>
        ))}
      </motion.span>
    </>
  );
}
