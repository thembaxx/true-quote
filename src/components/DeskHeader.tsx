"use client";

import { useState } from "react";
import Link from "next/link";
import { List, Plus } from "@phosphor-icons/react";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { Wordmark } from "@/components/brand";
import { DeskMenu } from "@/components/DeskMenu";
import { press, spring } from "@/lib/motion";
import type { Profile } from "@/lib/profile";

/**
 * Scroll-reactive frosted chrome for the desk: the app name on the left, the
 * new-comparison control and the menu on the right. A hairline border softly
 * surfaces as content scrolls beneath it.
 */
export function DeskHeader({
  onNewComparison,
  hasMessages = false,
  profile,
  onProfileChange,
}: {
  onNewComparison: () => void;
  hasMessages?: boolean;
  profile: Profile;
  onProfileChange: (profile: Profile) => void;
}) {
  const { scrollY } = useScroll();
  const dividerOpacity = useTransform(scrollY, [0, 20], [0, 1]);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header
      data-material="chrome"
      className="sticky top-0 z-40 bg-canvas/82 backdrop-blur-2xl backdrop-saturate-150"
    >
      <div className="mx-auto flex h-14 w-full max-w-[86rem] items-center justify-between gap-3 px-5 sm:px-8">
        <Link
          href="/"
          aria-label="True Quote home"
          className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <Wordmark className="text-[1.0625rem]" />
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
          <motion.button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-haspopup="dialog"
            title="Menu"
            whileTap={press}
            transition={spring.snappy}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink-muted transition-colors duration-short ease-ui hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <List aria-hidden className="size-5" weight="bold" />
          </motion.button>
        </div>
      </div>
      <motion.div
        aria-hidden
        style={{ opacity: dividerOpacity }}
        className="pointer-events-none h-px w-full bg-line"
      />
      <DeskMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        profile={profile}
        onProfileChange={onProfileChange}
      />
    </header>
  );
}
