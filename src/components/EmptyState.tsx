"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { cardPress, spring } from "@/lib/motion";
import { ENTRY_LEGAL_LINKS, ENTRY_SUGGESTIONS, ENTRY_TRUST_LINE } from "@/lib/entry-data";
import { dispatchFillIntent } from "@/lib/refine-event";

/**
 * The first run: decisive headline, inline composer, and three example chips
 * that fill the composer with a full worked prompt. Zero contact gate.
 * Settled on first paint with no entrance state: content is readable at
 * capture and under reduced motion, and interactive boxes measure at their
 * true size. Only press feedback on the chips animates.
 */
export function EmptyState({ composer }: { composer: ReactNode }) {
  return (
    <section
      aria-labelledby="start-heading"
      className="relative mx-auto flex w-full max-w-[52rem] flex-1 flex-col justify-center pb-10 pt-6 sm:pb-12 sm:pt-8"
    >
      <div className="relative flex flex-col items-center text-center">
        <h1
          id="start-heading"
          className="max-w-[30ch] text-balance text-title-2 font-medium text-ink"
        >
          Medical aid, car cover, and personal loans in one place.
        </h1>
        <p className="mt-3 text-callout text-ink-muted">
          <span className="font-medium text-ink">Ask once.</span> Compare side by side.
        </p>
      </div>

      <div className="relative mt-6">{composer}</div>

      <div
        className="relative mt-5 flex flex-wrap items-center justify-center gap-2 lg:flex-nowrap"
        role="group"
        aria-label="Example comparisons"
      >
        {ENTRY_SUGGESTIONS.map((suggestion) => (
          <motion.button
            key={suggestion.id}
            type="button"
            aria-label={`Fill the composer with: ${suggestion.prompt}`}
            onClick={() => dispatchFillIntent(suggestion.prompt)}
            whileTap={cardPress}
            transition={spring.tactile}
            className="squircle inline-flex min-h-12 shrink-0 items-center gap-2 rounded-row border border-line bg-shell px-3.5 text-callout font-medium text-ink transition-[background-color,border-color,color] duration-link-quick ease-strong-out tabular-nums [@media(hover:hover)_and_(pointer:fine)]:hover:border-edge [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span>{suggestion.label}</span>
          </motion.button>
        ))}
      </div>

      <p className="mx-auto mt-6 max-w-[52ch] text-pretty text-center text-footnote text-ink-muted">
        From dated datasets. Medical rates are published scheme cards; the rest are indicative.
      </p>

      <p className="mx-auto mt-5 max-w-[52ch] text-pretty text-center text-footnote text-ink-muted">
        {ENTRY_TRUST_LINE}
      </p>

      <nav
        aria-label="Legal"
        className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-caption text-ink-subtle"
      >
        {ENTRY_LEGAL_LINKS.map((link, index) => (
          <span key={link.href} className="inline-flex items-center gap-2">
            {index > 0 ? (
              <span aria-hidden className="text-ink-subtle/60">
                ·
              </span>
            ) : null}
            <Link
              href={link.href}
              className="inline-flex min-h-12 min-w-11 items-center justify-center rounded-control px-1 underline-offset-4 transition-[color,transform] duration-link-quick ease-strong-out active:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              {link.label}
            </Link>
          </span>
        ))}
      </nav>
    </section>
  );
}
