"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, List, Plus, Scales } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { Brand } from "@/components/brand";
import { DeskMenu } from "@/components/DeskMenu";
import { Button } from "@/components/ui/Button";
import { Tooltip } from "@/components/ui/Tooltip";
import { RollCount } from "@/components/ui/RollCount";
import { ENTRY_TRACE_LINE } from "@/lib/entry-data";
import { press, spring } from "@/lib/motion";
import type { Profile } from "@/lib/profile";

/**
 * Deep-purple announcement bar flush at the very top, then the top nav on
 * the purple canvas: purple leads both bands (plans/020 — the sunshine
 * token is illustration-only now), a hairline parting the two steps. The
 * nav is a flat, full-bleed LS Purple band (the design's top-nav
 * component, continuous with the hero canvas) with the white brand-mark
 * square left and pill actions right — white-outlined pills for the
 * quiet actions and a white pill for the menu. White text on purple
 * throughout (7.58:1). The announcement bar scrolls away; the nav stays
 * solid and sticky, so scrolling beneath it costs no blur work, and on
 * the entry screen it merges seamlessly into the purple hero band below.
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
    <>
      <div className="border-b border-on-hero-soft/20 bg-brand-700 text-on-hero">
        <div className="flex min-h-11 w-full items-center justify-center gap-3 px-4 py-1 sm:gap-4 sm:py-0">
          <p className="min-w-0 text-center text-caption sm:text-footnote">
            <span className="sm:hidden">Figures trace to dated rate tables</span>
            <span className="hidden sm:inline">{ENTRY_TRACE_LINE}.</span>
          </p>
          <Link
            href="/help"
            className="inline-flex min-h-11 shrink-0 items-center gap-1 text-caption font-medium text-on-hero underline underline-offset-4 transition-[color,transform] duration-micro ease-strong-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-hero sm:text-footnote"
          >
            Read more
            <ArrowRight aria-hidden className="size-3.5" weight="bold" />
          </Link>
        </div>
      </div>
      <header className="sticky top-0 z-40 bg-hero text-on-hero">
        <div className="mx-auto flex w-full max-w-[52rem] items-center justify-between gap-3 px-5 py-3 sm:px-8 lg:px-12 xl:max-w-[68rem]">
          <Link
            href="/"
            aria-label="QuoteDesk home"
            className="inline-flex min-h-11 items-center rounded-control transition-transform duration-micro ease-strong-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-canvas"
          >
            <Brand crowded={(savedCount > 0 && !!onCompare) || hasMessages} />
          </Link>

          <div className="flex shrink-0 items-center gap-1.5">
            <AnimatePresence initial={false}>
              {savedCount > 0 && onCompare && (
                <Tooltip
                  key="compare-saved"
                  label={`Compare saved quotes. ${savedCount} kept on this device`}
                >
                  <motion.button
                    type="button"
                    onClick={onCompare}
                    aria-label={`Compare ${savedCount} saved ${savedCount === 1 ? "quote" : "quotes"}`}
                    initial={{ opacity: 0, scale: 0.9, x: 6 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.9, x: 6 }}
                    whileTap={press}
                    transition={spring.snappy}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-on-hero-soft bg-transparent px-4 text-footnote font-medium text-on-hero transition-[background-color,border-color,color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-on-hero-soft/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas"
                  >
                    <Scales aria-hidden className="size-4" weight="bold" />
                    <span className="hidden whitespace-nowrap min-[430px]:inline">Compare</span>
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-on-hero px-1.5 py-0.5 text-caption font-semibold leading-none tabular-nums text-brand-700">
                      <RollCount value={savedCount} />
                    </span>
                  </motion.button>
                </Tooltip>
              )}
              {hasMessages && (
                <Tooltip
                  key="new-comparison"
                  label="Start a new comparison. Clears this conversation in this tab; kept quotes stay"
                >
                  <motion.button
                    ref={newButtonRef}
                    type="button"
                    onClick={() => setConfirmNew(true)}
                    aria-label="New comparison"
                    initial={{ opacity: 0, scale: 0.9, x: 6 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.9, x: 6 }}
                    whileTap={press}
                    transition={spring.snappy}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-on-hero-soft bg-transparent px-4 text-footnote font-medium text-on-hero transition-[background-color,border-color,color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-on-hero-soft/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas"
                  >
                    <Plus aria-hidden className="size-4" weight="bold" />
                    <span className="hidden whitespace-nowrap min-[430px]:inline">New</span>
                  </motion.button>
                </Tooltip>
              )}
            </AnimatePresence>
            <Tooltip label="Settings. Your details and appearance">
              <motion.button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open settings"
                aria-haspopup="dialog"
                whileTap={press}
                transition={spring.snappy}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-on-hero text-brand-700 transition-[background-color,color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-on-hero/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-canvas"
              >
                <List aria-hidden className="size-5" weight="bold" />
              </motion.button>
            </Tooltip>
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
              className="mx-auto w-full max-w-[52rem] px-5 pb-3 pt-2 sm:px-8 lg:px-12 xl:max-w-[68rem]"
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
    </>
  );
}
