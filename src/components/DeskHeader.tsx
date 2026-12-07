"use client";

import Link from "next/link";
import { Plus } from "@phosphor-icons/react";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { Brand } from "@/components/brand";
import { ThemeSwitch } from "@/components/theme-switch";
import { press, spring } from "@/lib/motion";

/**
 * Scroll-reactive frosted chrome for the desk: the wordmark on the left,
 * theme switch and new-comparison control on the right. A hairline border
 * softly surfaces as content scrolls beneath it.
 */
export function DeskHeader({
  onNewComparison,
  hasMessages = false,
}: {
  onNewComparison: () => void;
  hasMessages?: boolean;
}) {
  const { scrollY } = useScroll();
  const dividerOpacity = useTransform(scrollY, [0, 20], [0, 1]);

  return (
    <header className="sticky top-0 z-40 bg-canvas/82 backdrop-blur-2xl backdrop-saturate-150">
      <div className="mx-auto flex h-14 w-full max-w-[86rem] items-center justify-between gap-3 px-5 sm:px-8">
        <Link
          href="/"
          aria-label="True Quote home"
          className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <Brand />
        </Link>

        <div className="flex shrink-0 items-center gap-1.5">
          <AnimatePresence initial={false}>
            {hasMessages && (
              <motion.button
                key="new-comparison"
                type="button"
                onClick={onNewComparison}
                aria-label="New comparison"
                title="New comparison"
                initial={{ opacity: 0, scale: 0.9, x: 6 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.9, x: 6 }}
                whileTap={press}
                transition={spring.snappy}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-footnote font-medium text-ink-muted shadow-rest transition-colors duration-short hover:border-edge hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Plus aria-hidden className="size-4" weight="bold" />
                <span className="hidden whitespace-nowrap sm:inline">New</span>
              </motion.button>
            )}
          </AnimatePresence>
          <ThemeSwitch className="size-11" />
        </div>
      </div>
      <motion.div
        aria-hidden
        style={{ opacity: dividerOpacity }}
        className="pointer-events-none h-px w-full bg-line"
      />
    </header>
  );
}
