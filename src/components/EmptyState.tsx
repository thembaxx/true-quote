"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowCounterClockwise,
  ArrowRight,
  Bank,
  Car,
  CreditCard,
  Heartbeat,
} from "@phosphor-icons/react";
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
 * Quiet entry hero on the warm canvas: provenance trace, editorial
 * headline, elevated paper composer, and crisp hairline prompt ledger rows.
 *
 * Entrance choreography (motion/primitives): the headline settles at 60ms,
 * the prompt container at 120ms, and the example rows follow on the 55ms
 * editorial stagger. Every beat is an opacity fade plus a 10px drift, so
 * reduced-motion readers get the same order without the movement.
 */
/** The entry choreography plays once per page session; returning via
 * "New comparison" lands on the settled hero instead of replaying it. */
let heroPlayed = false;

export function EmptyState({
  composer,
  lastAsk,
}: {
  composer: ReactNode;
  /** The last ask submitted on this device, offered back for editing — never auto-sent. */
  lastAsk?: string | null;
}) {
  const [played] = useState(() => heroPlayed);
  useEffect(() => {
    heroPlayed = true;
  }, []);
  const revealDuration = played ? 0 : undefined;
  return (
    <section
      aria-labelledby="start-heading"
      className="relative mx-auto flex w-full max-w-[38rem] flex-1 flex-col justify-center pb-8 pt-2 sm:pb-12 sm:pt-6"
    >
      <div className="relative flex flex-col items-start text-left">
        <EditorialReveal delay={0.06} duration={revealDuration} className="w-full">
          <h1
            id="start-heading"
            className="max-w-[18ch] text-balance text-large-title font-bold text-ink"
          >
            {played ? "A smarter way to compare." : <WordReveal text="A smarter way to compare." />}
          </h1>
        </EditorialReveal>
        <EditorialReveal delay={0.06} duration={revealDuration} className="mt-4 max-w-narrow">
          <p className="text-body text-ink-muted">
            Medical aid, car cover, personal loans and credit cards, side by side. See the catch
            first.
          </p>
        </EditorialReveal>
      </div>

      <EditorialReveal delay={0.12} duration={revealDuration} className="relative mt-6 sm:mt-7">
        {composer}
      </EditorialReveal>

      {lastAsk ? (
        <EditorialReveal delay={0.16} duration={revealDuration} className="relative mt-4">
          <motion.button
            type="button"
            aria-describedby="entry-last-ask-action"
            onClick={() => dispatchFillIntent(lastAsk)}
            whileTap={{ scale: TAP_SCALE }}
            transition={SPRING_TACTILE}
            className="inline-flex min-h-11 w-full items-center gap-3 rounded-card border border-line bg-shell px-5 py-3 text-left shadow-rest transition-colors duration-micro ease-strong-out active:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-xs bg-inset text-ink-muted"
            >
              <ArrowCounterClockwise aria-hidden className="size-4.5" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
              <span className="text-callout font-medium text-ink">Your last comparison</span>
              <span className="max-w-full truncate text-footnote text-ink-muted">{lastAsk}</span>
            </span>
            <span id="entry-last-ask-action" className="sr-only">
              Fills the box above with your last comparison. Check the details, then send when
              ready.
            </span>
          </motion.button>
        </EditorialReveal>
      ) : null}

      <div role="group" aria-label="Example comparisons" className="relative mt-5">
        <EditorialReveal
          delay={0.18}
          duration={revealDuration}
          className="flex items-center gap-3 px-1"
        >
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
          delayChildren={played ? 0 : 0.18}
          aria-label="Example comparison rows"
          className="mt-5 flex flex-col divide-y divide-line overflow-hidden rounded-card border border-line bg-shell shadow-rest"
        >
          {ENTRY_SUGGESTIONS.map((suggestion) => {
            const SuggestionIcon = SUGGESTION_ICONS[suggestion.id as keyof typeof SUGGESTION_ICONS];
            return (
              <StaggerCard key={suggestion.id}>
                <motion.button
                  type="button"
                  aria-describedby={`entry-suggestion-action-${suggestion.id}`}
                  onClick={() => dispatchFillIntent(suggestion.prompt)}
                  whileTap={{ scale: TAP_SCALE }}
                  transition={SPRING_TACTILE}
                  className="group inline-flex min-h-13 w-full items-center gap-3 px-5 py-2 text-left transition-colors duration-micro ease-strong-out active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/75 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                >
                  <span
                    aria-hidden
                    className="grid size-8 shrink-0 place-items-center rounded-xs bg-inset text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-accent"
                  >
                    {SuggestionIcon ? <SuggestionIcon aria-hidden className="size-4.5" /> : null}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col items-start min-[480px]:flex-row min-[480px]:items-baseline min-[480px]:gap-2.5">
                    <span className="shrink-0 text-callout font-medium text-ink">
                      {suggestion.label}
                    </span>
                    <span className="min-w-0 text-micro text-ink-muted min-[480px]:truncate">
                      {" "}
                      {suggestion.detail}
                    </span>
                  </span>
                  <ArrowRight
                    aria-hidden
                    className="size-4 shrink-0 text-ink-subtle transition-transform duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-ink"
                    weight="bold"
                  />
                </motion.button>
                <span id={`entry-suggestion-action-${suggestion.id}`} className="sr-only">
                  Fill the composer with: {suggestion.prompt}
                </span>
              </StaggerCard>
            );
          })}
        </StaggerDeck>
      </div>
    </section>
  );
}
