"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Bank, Car, CaretRight, Heartbeat } from "@phosphor-icons/react";
import { cardPress, spring } from "@/lib/motion";
import { ENTRY_LEGAL_LINKS, ENTRY_SUGGESTIONS, ENTRY_TRUST_LINE } from "@/lib/entry-data";
import { dispatchFillIntent } from "@/lib/refine-event";
import { CreditLine } from "@/components/CreditLine";
import { Tooltip } from "@/components/ui/Tooltip";

const SUGGESTION_ICONS = {
  "medical-aid": Heartbeat,
  "car-cover": Car,
  "personal-loan": Bank,
} as const;

/**
 * The first run on the purple canvas: the hero band floods its section in
 * LS Purple (the band itself is drawn by the page, full-bleed) with white
 * display type at weight 400, and the white composer and example rows sit
 * on it like the white dashboard surfaces in the spec — the purple-to-
 * white transition is the only depth move. Kept deliberately thin (the
 * marketing site carries the explanation): one headline, one line of
 * copy, the composer, and the three example prompts as stacked pill rows
 * that fill the composer for editing. Zero contact gate. Settled on first
 * paint with no entrance state: content is readable at capture and under
 * reduced motion, and interactive boxes measure at their true size. Only
 * press feedback on the rows animates.
 */
export function EmptyState({ composer }: { composer: ReactNode }) {
  return (
    <section
      aria-labelledby="start-heading"
      className="relative mx-auto flex w-full max-w-[36rem] flex-1 flex-col justify-center pb-10 pt-6 sm:pb-12 sm:pt-8"
    >
      <div className="relative flex flex-col items-center text-center">
        <h1
          id="start-heading"
          className="max-w-[24ch] text-balance text-large-title font-normal text-on-hero"
        >
          A smarter way to compare.
        </h1>
        <p className="mt-4 text-body text-on-hero">Compare side by side. See the catch first.</p>
      </div>

      <div className="relative mt-6">{composer}</div>

      <div
        className="relative mt-3 flex flex-col gap-2"
        role="group"
        aria-label="Example comparisons"
      >
        {ENTRY_SUGGESTIONS.map((suggestion) => {
          const SuggestionIcon = SUGGESTION_ICONS[suggestion.id as keyof typeof SUGGESTION_ICONS];
          return (
            <Tooltip key={suggestion.id} label="Fills the composer. Edit it, then send">
              <motion.button
                type="button"
                aria-label={`Fill the composer with: ${suggestion.prompt}`}
                onClick={() => dispatchFillIntent(suggestion.prompt)}
                whileTap={cardPress}
                transition={spring.tactile}
                className="group inline-flex min-h-12 w-full items-center gap-2.5 rounded-pill border border-line bg-surface-raised pl-2.5 pr-4 text-left transition-[background-color,border-color,color] duration-link-quick ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:border-edge [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas"
              >
                <span
                  aria-hidden
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-fill text-on-accent"
                >
                  {SuggestionIcon ? (
                    <SuggestionIcon aria-hidden className="size-4" weight="fill" />
                  ) : null}
                </span>
                {/* One baseline-aligned run, not separate flex items: the
                    detail yields first (the qualifier truncates before the
                    label ever ellipsizes), and less left padding buys it room. */}
                <span className="flex min-w-0 flex-1 items-baseline gap-2.5">
                  <span className="shrink-0 text-callout font-normal text-ink">
                    {suggestion.label}
                  </span>
                  <span className="min-w-0 truncate text-footnote tabular-nums text-ink-muted">
                    {suggestion.detail}
                  </span>
                </span>
                <CaretRight
                  aria-hidden
                  weight="bold"
                  className="size-4 shrink-0 text-ink-subtle transition-[color,transform] duration-link-quick ease-strong-out group-hover:translate-x-0.5 group-hover:text-ink"
                />
              </motion.button>
            </Tooltip>
          );
        })}
      </div>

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
              className="inline-flex min-h-12 min-w-11 items-center justify-center rounded-control px-1 underline-offset-4 transition-[color,transform] duration-link-quick ease-strong-out active:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas"
            >
              {link.label}
            </Link>
          </span>
        ))}
      </nav>

      <CreditLine tone="hero" className="mt-1" />
    </section>
  );
}
