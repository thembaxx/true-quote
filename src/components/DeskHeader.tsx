"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { List, Plus, Scales } from "@phosphor-icons/react";
import { AnimatePresence, motion, useScroll, useTransform } from "motion/react";
import { Wordmark } from "@/components/brand";
import { DeskMenu } from "@/components/DeskMenu";
import { Button } from "@/components/ui/Button";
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
  savedCount = 0,
  onCompare,
  profile,
  onProfileChange,
}: {
  onNewComparison: () => void;
  hasMessages?: boolean;
  /** Quotes on the compare shelf; the compare control appears once there is one. */
  savedCount?: number;
  onCompare?: () => void;
  profile: Profile;
  onProfileChange: (profile: Profile) => void;
}) {
  const { scrollY } = useScroll();
  const dividerOpacity = useTransform(scrollY, [0, 20], [0, 1]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const confirmRef = useRef<HTMLDivElement>(null);
  const newButtonRef = useRef<HTMLButtonElement>(null);

  // The confirmation opens below the header, so focus is moved into it; Escape
  // closes it and returns the caret to the New control.
  useEffect(() => {
    if (!confirmNew) return;
    confirmRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setConfirmNew(false);
        newButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmNew]);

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
            {savedCount > 0 && onCompare && (
              <motion.button
                key="compare-saved"
                type="button"
                onClick={onCompare}
                aria-label={`Compare ${savedCount} saved ${savedCount === 1 ? "quote" : "quotes"}`}
                title="Compare saved quotes"
                initial={{ opacity: 0, scale: 0.9, x: 6 }}
                animate={{ opacity: 1, scale: 1, x: 0 }}
                exit={{ opacity: 0, scale: 0.9, x: 6 }}
                whileTap={press}
                transition={spring.snappy}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-control border border-line bg-surface px-2.5 text-footnote font-medium text-ink-muted shadow-rest transition-colors duration-short hover:border-edge hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-3"
              >
                <Scales aria-hidden className="size-4" weight="bold" />
                <span className="hidden whitespace-nowrap sm:inline">Compare</span>
                <motion.span
                  key={savedCount}
                  initial={{ scale: 0.85, opacity: 0.6 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={spring.snappy}
                  className="inline-flex min-w-5 items-center justify-center rounded-full bg-muted px-1.5 py-0.5 text-[11px] font-semibold leading-none tabular-nums text-ink"
                >
                  {savedCount}
                </motion.span>
              </motion.button>
            )}
            {hasMessages && (
              <motion.button
                key="new-comparison"
                ref={newButtonRef}
                type="button"
                onClick={() => setConfirmNew(true)}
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
      <AnimatePresence initial={false}>
        {confirmNew && (
          <motion.div
            key="confirm-new"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={spring.gentle}
            className="mx-auto w-full max-w-[86rem] px-5 pb-3 sm:px-8"
          >
            <div
              ref={confirmRef}
              role="region"
              aria-label="Confirm new comparison"
              tabIndex={-1}
              className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-line bg-surface px-3.5 py-3 shadow-rest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <p className="max-w-[52ch] text-footnote leading-relaxed text-ink-muted">
                Start a new comparison? This clears the conversation in this tab. Quotes you kept
                stay on this device.
              </p>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setConfirmNew(false);
                    newButtonRef.current?.focus();
                  }}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setConfirmNew(false);
                    onNewComparison();
                  }}
                >
                  Start new
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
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
