"use client";

import { BrandMark, Wordmark } from "./brand";
import type { ReactNode } from "react";
import {
  ArrowCounterClockwise,
  ArrowUpRight,
  Bank,
  Car,
  CreditCard,
  Heartbeat,
  SlidersHorizontal,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { SPRING_TACTILE, TAP_SCALE } from "@/lib/motion";

import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { dispatchFillIntent } from "@/lib/refine-event";
const SUGGESTION_ICONS = {
  "medical-aid": Heartbeat,
  "car-cover": Car,
  "personal-loan": Bank,
  "credit-card": CreditCard,
} as const;

export function EmptyState({
  composer,
  ready = true,
  lastAsk,
  onSetDefaults,
}: {
  ready?: boolean;
  composer: ReactNode | ((setup: ReactNode) => ReactNode);
  /** The last ask submitted on this device, offered back for editing — never auto-sent. */
  lastAsk?: string | null;
  /** Opens the optional three-step setup. Opt-in only: the hero never
   *  auto-opens it, and finishing it is the user's explicit send. */
  onSetDefaults?: () => void;
}) {
  const setup = onSetDefaults && (
    <motion.button
      type="button"
      disabled={!ready}
      aria-label="Set defaults first · Optional, 3 steps"
      onClick={onSetDefaults}
      whileTap={{ scale: TAP_SCALE }}
      transition={SPRING_TACTILE}
      className="setup-trigger inline-flex min-h-11 items-center gap-2 rounded-full bg-inset px-4 text-caption font-medium text-ink transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-soft [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <SlidersHorizontal aria-hidden className="size-5" />
      <span>
        Set defaults<span className="max-[440px]:sr-only"> first</span>
      </span>
    </motion.button>
  );

  return (
    <section aria-labelledby="start-heading" className="relative mx-auto w-full max-w-[47rem]">
      <div className="relative text-center">
        {!ready && (
          <div
            aria-hidden
            className="launch-mark absolute inset-0 z-10 items-center justify-center gap-1 bg-shell"
          >
            <BrandMark className="size-14" />
            <Wordmark className="text-large-title" />
          </div>
        )}
        <h1 id="start-heading" className="text-balance text-large-title font-semibold text-ink">
          A smarter way to <span className="text-accent">compare.</span>
        </h1>
        <p className="mx-auto mt-3 max-w-prose text-pretty text-body text-ink-muted sm:text-body">
          See the costs and the catch. No sign-up or phone number needed.
        </p>
      </div>
      <div className="relative mt-6 sm:mt-9">
        {typeof composer === "function" ? (
          composer(setup)
        ) : (
          <>
            {composer}
            {setup}
          </>
        )}
      </div>
      {lastAsk ? (
        <div className="relative mt-4">
          <motion.button
            type="button"
            disabled={!ready}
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
              <span className="max-w-full truncate text-footnote text-ink-muted">
                Review your previous question before sending
              </span>
            </span>
            <span id="entry-last-ask-action" className="sr-only">
              Fills the box above with your last comparison. Check the details, then send when
              ready.
            </span>
          </motion.button>
        </div>
      ) : null}

      <div role="group" aria-label="Example comparisons" className="relative mt-7">
        <p className="mb-3 text-center text-caption text-ink-muted">
          Try an example, then make it yours
        </p>
        <div className="example-grid grid grid-cols-1 gap-2 min-[520px]:grid-cols-3">
          {[
            ENTRY_SUGGESTIONS[0],
            {
              ...ENTRY_SUGGESTIONS[2],
              label: "Check affordability",
              prompt: "Can I afford this loan? " + ENTRY_SUGGESTIONS[2].prompt,
            },
            {
              ...ENTRY_SUGGESTIONS[3],
              label: "Understand a fee",
              detail: "Credit card fees",
              prompt: "What does a credit card account fee cover, and when do I pay it?",
            },
          ].map((suggestion) => {
            const SuggestionIcon = SUGGESTION_ICONS[suggestion.id as keyof typeof SUGGESTION_ICONS];
            return (
              <div key={suggestion.id}>
                <motion.button
                  type="button"
                  disabled={!ready}
                  aria-describedby={`entry-suggestion-action-${suggestion.id}`}
                  onClick={() => dispatchFillIntent(suggestion.prompt)}
                  whileTap={{ scale: TAP_SCALE }}
                  transition={SPRING_TACTILE}
                  className="example-tile group grid h-full w-full grid-cols-[auto_1fr] items-center gap-x-3 min-[520px]:flex min-[520px]:flex-col min-[520px]:items-start rounded-card border border-transparent bg-shell p-3 sm:p-4 text-left transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span className="row-span-2 flex w-full min-[520px]:mb-3 items-start justify-between">
                    <span
                      aria-hidden
                      className="example-symbol relative isolate grid size-11 place-items-center rounded-control bg-accent-soft text-accent"
                    >
                      {SuggestionIcon && <SuggestionIcon className="size-6" weight="duotone" />}
                    </span>
                    <ArrowUpRight
                      aria-hidden
                      className="mt-1 hidden size-4 text-ink-muted min-[520px]:block"
                    />
                  </span>
                  <span className="text-left text-body font-semibold text-ink">
                    {suggestion.label}
                  </span>
                  <span className="text-left text-body text-ink-muted">{suggestion.detail}</span>
                </motion.button>
                <span id={`entry-suggestion-action-${suggestion.id}`} className="sr-only">
                  Fill the composer with: {suggestion.prompt}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
