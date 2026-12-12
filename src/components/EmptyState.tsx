"use client";

import type { ReactNode } from "react";
import { ArrowRight, Bank, Car, CreditCard, Heartbeat } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { SPRING_TACTILE, TAP_SCALE } from "@/lib/motion";
import { EditorialReveal, StaggerCard, StaggerDeck } from "@/components/motion/primitives";
import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { dispatchFillIntent } from "@/lib/refine-event";
import { EmptyCollage } from "@/components/ui/EmptyCollage";
import { WordReveal } from "@/components/ui/WordReveal";

const SUGGESTION_ICONS = {
  "medical-aid": Heartbeat,
  "car-cover": Car,
  "personal-loan": Bank,
  "credit-card": CreditCard,
} as const;

/**
 * Quiet Swiss entry hero on warm alabaster: provenance trace, editorial
 * headline, elevated paper composer, and crisp hairline prompt ledger rows.
 *
 * Entrance choreography (motion/primitives): the headline settles at 60ms,
 * the prompt container at 120ms, and the example rows follow on the 55ms
 * editorial stagger. Every beat is an opacity fade plus a 10px drift, so
 * reduced-motion readers get the same order without the movement.
 */
export function EmptyState({ composer }: { composer: ReactNode }) {
  return (
    <section
      aria-labelledby="start-heading"
      className="relative mx-auto flex w-full max-w-[38rem] flex-1 flex-col justify-center pb-8 pt-2 sm:pb-12 sm:pt-6"
    >
      <div className="relative flex flex-col items-center text-center">
        <EditorialReveal delay={0.06} className="w-full">
          <h1
            id="start-heading"
            className="mx-auto max-w-[18ch] text-balance text-large-title font-normal text-ink"
          >
            <WordReveal text="A smarter way to compare." />
          </h1>
        </EditorialReveal>
        <EditorialReveal delay={0.06} className="mt-4 max-w-narrow">
          <p className="text-body text-ink-muted">
            Medical aid, car cover, personal loans and credit cards, side by side. See the catch
            first.
          </p>
        </EditorialReveal>
      </div>

      <EditorialReveal delay={0.12} className="relative mt-6 sm:mt-7">
        {composer}
      </EditorialReveal>

      <div role="group" aria-label="Example comparisons" className="relative mt-5">
        <EditorialReveal delay={0.18} className="flex items-center gap-3 px-1">
          <EmptyCollage />
          <span className="flex flex-col gap-1.5">
            <span className="block text-footnote font-semibold leading-none text-ink">
              Start from an example
            </span>
            <span className="block text-caption text-ink-muted">
              Tap one and it fills the box above. Nothing sends until you do.
            </span>
          </span>
        </EditorialReveal>
        <StaggerDeck
          delayChildren={0.18}
          aria-label="Example comparison rows"
          className="squircle mt-5 flex flex-col divide-y divide-line overflow-hidden rounded-card border border-line bg-shell shadow-rest"
        >
          {ENTRY_SUGGESTIONS.map((suggestion) => {
            const SuggestionIcon = SUGGESTION_ICONS[suggestion.id as keyof typeof SUGGESTION_ICONS];
            return (
              <StaggerCard key={suggestion.id}>
                <motion.button
                  type="button"
                  aria-label={`Fill the composer with: ${suggestion.prompt}`}
                  onClick={() => dispatchFillIntent(suggestion.prompt)}
                  whileTap={{ scale: TAP_SCALE }}
                  transition={SPRING_TACTILE}
                  className="group inline-flex min-h-13 w-full items-center gap-3 px-4 py-2 text-left transition-colors duration-micro ease-strong-out active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/75 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                >
                  <span
                    aria-hidden
                    className="squircle grid size-8 shrink-0 place-items-center rounded-xs bg-inset text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-accent"
                  >
                    {SuggestionIcon ? <SuggestionIcon aria-hidden className="size-4.5" /> : null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col items-start min-[480px]:flex-row min-[480px]:items-baseline min-[480px]:gap-2.5">
                    <span className="shrink-0 text-callout font-medium text-ink">
                      {suggestion.label}
                    </span>
                    <span className="min-w-0 text-micro text-ink-muted min-[480px]:truncate">
                      {suggestion.detail}
                    </span>
                  </span>
                  <ArrowRight
                    aria-hidden
                    className="size-4 shrink-0 text-ink-subtle transition-transform duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-ink"
                    weight="bold"
                  />
                </motion.button>
              </StaggerCard>
            );
          })}
        </StaggerDeck>
      </div>
    </section>
  );
}
