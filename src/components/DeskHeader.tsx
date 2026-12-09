"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { List, Plus, Scales } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { Brand } from "@/components/brand";
import { DeskMenu } from "@/components/DeskMenu";
import { Button } from "@/components/ui/Button";
import { RollCount } from "@/components/ui/RollCount";
import { press, spring } from "@/lib/motion";
import type { Profile } from "@/lib/profile";

/**
 * The top nav on the green canvas: a flat, full-bleed Cash Green band
 * (the design's top-nav component) with the black brand-mark square left
 * and pill actions right — white-outlined pills for the quiet actions, a
 * black circle for the menu. Black text on green throughout (11.67:1). It
 * stays solid and sticky, so scrolling beneath it costs no blur work, and
 * on the entry screen it merges seamlessly into the green hero band below.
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
    <header className="sticky top-0 z-40 bg-canvas-green text-on-green">
      <div className="mx-auto flex w-full max-w-[52rem] items-center justify-between gap-3 px-5 py-3 sm:px-8 lg:px-12 xl:max-w-[68rem]">
        <Link
          href="/"
          aria-label="QuoteDesk home"
          className="inline-flex min-h-11 items-center rounded-control transition-transform duration-link-quick ease-strong-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <Brand />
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
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-on-green-soft bg-transparent px-4 text-footnote font-normal text-on-green transition-[background-color,border-color,color] duration-link-quick ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-on-green-soft/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Scales aria-hidden className="size-4" weight="bold" />
                <span className="hidden whitespace-nowrap sm:inline">Compare</span>
                <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-ink px-1.5 py-0.5 text-caption font-semibold leading-none tabular-nums text-canvas">
                  <RollCount value={savedCount} />
                </span>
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
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-on-green-soft bg-transparent px-4 text-footnote font-normal text-on-green transition-[background-color,border-color,color] duration-link-quick ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-on-green-soft/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-canvas transition-[background-color,color] duration-link-quick ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ink/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
            className="mx-auto w-full max-w-[52rem] pb-3 pt-2 xl:max-w-[68rem]"
          >
            <div
              ref={confirmRef}
              role="region"
              aria-label="Confirm new comparison"
              tabIndex={-1}
              className="squircle flex flex-wrap items-center justify-between gap-3 rounded-row border border-line/60 bg-shell px-4 py-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <p className="max-w-[52ch] text-footnote text-ink-muted">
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
      <DeskMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        profile={profile}
        onProfileChange={onProfileChange}
      />
    </header>
  );
}
