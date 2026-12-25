"use client";

import { ArrowRight } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { duration, ease } from "@/lib/motion";
import { dispatchFillIntent } from "@/lib/refine-event";

export function NewChatSuggestions({ ready = true }: { ready?: boolean }) {
  const reduce = useAppReducedMotion();
  return (
    <div data-new-chat-suggestions>
      <div
        className="grid overflow-hidden rounded-row bg-inset/80 sm:grid-cols-2"
        aria-label="Example comparisons"
        role="group"
      >
        {ENTRY_SUGGESTIONS.map((suggestion, index) => (
          <motion.button
            key={suggestion.id}
            type="button"
            disabled={!ready}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              reduce
                ? { duration: 0 }
                : { duration: duration.short, delay: 0.04 * index, ease: ease.out }
            }
            whileTap={reduce || !ready ? undefined : { scale: 0.985 }}
            className="group flex min-h-13 items-center justify-between gap-3 border-b border-line/70 px-4 text-start text-body text-ink transition-colors duration-micro ease-ui last:border-b-0 active:bg-line/50 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-line/35 sm:odd:border-r sm:odd:border-line/70 sm:[&:nth-last-child(-n+2)]:border-b-0 focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent disabled:opacity-50"
            onClick={() => dispatchFillIntent(suggestion.prompt, false)}
          >
            <span>{suggestion.label}</span>
            <ArrowRight
              aria-hidden
              className="size-4 shrink-0 text-ink-muted transition-transform duration-micro ease-ui group-active:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5"
            />
          </motion.button>
        ))}
      </div>
    </div>
  );
}
