"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Bank, Car, Heartbeat } from "@phosphor-icons/react";
import { cardPress, spring, staggerDelay } from "@/lib/motion";
import { ENTRY_LEGAL_LINKS, ENTRY_SUGGESTIONS, ENTRY_TRUST_LINE } from "@/lib/entry-data";
import { dispatchFillIntent } from "@/lib/refine-event";
import { CreditLine } from "@/components/CreditLine";
import { WordReveal } from "@/components/ui/WordReveal";

const SUGGESTION_ICONS = {
  "medical-aid": Heartbeat,
  "car-cover": Car,
  "personal-loan": Bank,
} as const;

/**
 * The first run on the purple canvas: the hero band floods its section in
 * LS Purple (the band itself is drawn by the page, full-bleed) with white
 * display type at weight 400, and the white composer and the quiet
 * hairline example list sit on it — the purple-to-white transition is the
 * only depth move. Kept deliberately thin (the marketing site carries the
 * explanation): one headline, one line of copy, the composer, and the
 * three example prompts as hairline rows that fill the composer for
 * editing. Zero contact gate.
 *
 * First-load entrance (plans/020): the headline reveals word by word
 * (WordReveal), then copy, composer and rows fade up on the one 40ms
 * stagger, capped at six steps. Opacity and transform only, so layout
 * and measured boxes never move; everything settles within a second.
 * Reduced motion renders the settled state immediately, and only press
 * feedback animates after that.
 */
export function EmptyState({ composer }: { composer: ReactNode }) {
  const reduce = useReducedMotion();
  const rise = (index: number) =>
    reduce
      ? { initial: false as const }
      : {
          initial: { opacity: 0, y: 8 },
          transition: { ...spring.gentle, delay: staggerDelay(index) },
        };

  return (
    <section
      aria-labelledby="start-heading"
      className="relative mx-auto flex w-full max-w-[36rem] flex-1 flex-col justify-center pb-10 pt-4 sm:pb-12 sm:pt-8"
    >
      <div className="relative flex flex-col items-center text-center">
        <h1
          id="start-heading"
          className="max-w-[24ch] text-balance text-large-title font-normal text-on-hero"
        >
          <WordReveal text="A smarter way to compare." />
        </h1>
        <motion.p
          {...rise(1)}
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 text-body text-on-hero"
        >
          Medical aid, car cover and personal loans, side by side. See the catch first.
        </motion.p>
      </div>

      <motion.div {...rise(2)} animate={{ opacity: 1, y: 0 }} className="relative mt-5 sm:mt-6">
        {composer}
      </motion.div>

      <div role="group" aria-label="Example comparisons" className="relative mt-4">
        {/* Visible on every pointer, unlike the tooltip this replaces: a tap
            fills rather than sends, and touch users never see a hover hint. */}
        <motion.p
          {...rise(3)}
          animate={{ opacity: 1, y: 0 }}
          className="px-1 text-caption text-on-hero/80"
        >
          Examples fill the box above. Edit, then send.
        </motion.p>
        <div className="mt-2 flex flex-col divide-y divide-on-hero/25 border-y border-on-hero/25">
          {ENTRY_SUGGESTIONS.map((suggestion, index) => {
            const SuggestionIcon = SUGGESTION_ICONS[suggestion.id as keyof typeof SUGGESTION_ICONS];
            return (
              <motion.button
                key={suggestion.id}
                type="button"
                aria-label={`Fill the composer with: ${suggestion.prompt}`}
                onClick={() => dispatchFillIntent(suggestion.prompt)}
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                whileTap={cardPress}
                transition={{ ...spring.snappy, delay: staggerDelay(index + 3) }}
                className="inline-flex min-h-12 w-full items-center gap-3 px-2 py-2 text-left transition-[background-color] duration-micro ease-strong-out active:bg-on-hero/15 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-on-hero/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas"
              >
                <span aria-hidden className="grid size-6 shrink-0 place-items-center text-on-hero">
                  {SuggestionIcon ? <SuggestionIcon aria-hidden className="size-5" /> : null}
                </span>
                {/* Below 480px the label and detail stack, so a figure such as
                    the loan term never ellipsizes mid-number; at 480px and up
                    they sit on one baseline and the detail yields first. */}
                <span className="flex min-w-0 flex-1 flex-col items-start min-[480px]:flex-row min-[480px]:items-baseline min-[480px]:gap-2.5">
                  <span className="shrink-0 text-callout font-normal text-on-hero">
                    {suggestion.label}
                  </span>
                  <span className="min-w-0 text-footnote text-on-hero/80 min-[480px]:truncate">
                    {suggestion.detail}
                  </span>
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <motion.div {...rise(6)} animate={{ opacity: 1, y: 0 }}>
        <p className="mt-6 text-center text-footnote text-on-hero">{ENTRY_TRUST_LINE}</p>

        <nav
          aria-label="Legal"
          className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-caption text-on-hero"
        >
          {ENTRY_LEGAL_LINKS.map((link, index) => (
            <span key={link.href} className="inline-flex items-center gap-2">
              {index > 0 ? (
                <span aria-hidden className="text-on-hero/60">
                  ·
                </span>
              ) : null}
              <Link
                href={link.href}
                className="inline-flex min-h-12 min-w-11 items-center justify-center rounded-control px-1 underline-offset-4 transition-[color,transform] duration-micro ease-strong-out active:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas"
              >
                {link.label}
              </Link>
            </span>
          ))}
        </nav>

        <CreditLine tone="hero" className="mt-1" />
      </motion.div>
    </section>
  );
}
