"use client";

import type { ReactNode } from "react";
import {
  ArrowCounterClockwise,
  ArrowRight,
  ArrowUpRight,
  Bank,
  Car,
  CreditCard,
  Heartbeat,
  SlidersHorizontal,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { SPRING_TACTILE, TAP_SCALE } from "@/lib/motion";

import { EntryProofReceipt } from "@/components/EntryProofReceipt";
import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { datasetFreshnessLine, datasetScopeLine } from "@/lib/dataset-scope";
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
    <section aria-labelledby="start-heading" className="relative mx-auto w-full max-w-[72rem]">
      <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
        <div className="min-w-0">
          <div className="relative text-center lg:text-left">
            {/* The launch splash lives in page.tsx now: it overlays the whole
                desk until the chat id mints, so the server-rendered empty
                state is never seen in place of a restored conversation. */}
            <h1 id="start-heading" className="text-balance text-large-title font-semibold text-ink">
              A smarter way to <span className="text-accent">compare.</span>
            </h1>
            <p className="mx-auto mt-4 max-w-[36rem] text-pretty text-body text-ink-muted lg:mx-0">
              Compare the catch, not just the price. Every figure is priced from published rate
              tables, and the source travels with it.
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
                <span className="min-w-0 flex-1 truncate text-callout font-medium text-ink">
                  Your last comparison
                </span>
                <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
              </motion.button>
            </div>
          ) : null}

          <div role="group" aria-label="Example comparisons" className="relative mt-7">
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
                const SuggestionIcon =
                  SUGGESTION_ICONS[suggestion.id as keyof typeof SUGGESTION_ICONS];
                return (
                  <div key={suggestion.id}>
                    <motion.button
                      type="button"
                      disabled={!ready}
                      aria-describedby={`entry-suggestion-action-${suggestion.id}`}
                      onClick={() => dispatchFillIntent(suggestion.prompt)}
                      whileTap={{ scale: TAP_SCALE }}
                      transition={SPRING_TACTILE}
                      className="example-tile group grid h-full w-full grid-cols-[auto_1fr] items-center gap-x-3 min-[520px]:flex min-[520px]:flex-col min-[520px]:items-start rounded-card border border-line bg-shell p-3 text-left transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent/40 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-shell focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:p-4"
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
                      <span className="text-left text-body text-ink-muted">
                        {suggestion.detail}
                      </span>
                    </motion.button>
                    <span id={`entry-suggestion-action-${suggestion.id}`} className="sr-only">
                      Fill the composer with: {suggestion.prompt}
                    </span>
                  </div>
                );
              })}
            </div>
            {/* What this desk actually prices, counted from the datasets: a
                sorted list of five plans is never read as the whole market. */}
            <p className="mt-4 text-center text-footnote text-ink-muted lg:text-left">
              In this dataset: {datasetScopeLine()}
            </p>
            <p className="mt-1 text-center text-footnote text-ink-muted lg:text-left">
              {datasetFreshnessLine()}
            </p>
          </div>
        </div>

        <EntryProofReceipt className="mx-auto w-full max-w-[24rem] lg:max-w-none" />
      </div>
    </section>
  );
}
