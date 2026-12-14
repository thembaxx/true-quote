"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { List, Plus, Scales } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { Brand } from "@/components/brand";
import { DeskMenu } from "@/components/DeskMenu";
import { Button } from "@/components/ui/Button";
import { Tooltip } from "@/components/ui/Tooltip";
import { RollCount } from "@/components/ui/RollCount";
import { press, spring } from "@/lib/motion";
import type { Profile } from "@/lib/profile";

/**
 * Quiet single-row sticky navigation on frosted warm chrome. Provenance lives
 * inside the entry hero so the top bar keeps a compact 56px footprint on phones.
 */
export function DeskHeader({
  onNewComparison,
  hasMessages = false,
  savedCount = 0,
  onCompare,
  profile,
  onProfileChange,
  onReplayOnboarding,
}: {
  onNewComparison: () => void;
  hasMessages?: boolean;
  /** Quotes on the compare shelf; the compare control appears once there is one. */
  savedCount?: number;
  onCompare?: () => void;
  profile: Profile;
  onProfileChange: (profile: Profile) => void;
  /** Reopen the opening setup from Settings. */
  onReplayOnboarding?: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const confirmRef = useRef<HTMLDivElement>(null);
  const newButtonRef = useRef<HTMLButtonElement>(null);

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
      className="sticky top-0 z-40 border-b border-line bg-page/90 pt-[env(safe-area-inset-top)] text-ink backdrop-blur-md"
    >
      <div className="mx-auto flex w-full max-w-[52rem] items-center justify-between gap-3 px-5 py-2 sm:px-8 lg:px-12 xl:max-w-[68rem]">
        <Link
          href="/"
          aria-label="QuoteDesk home"
          className="inline-flex min-h-11 items-center rounded-control transition-transform duration-micro ease-strong-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <Brand crowded={(savedCount > 0 && !!onCompare) || hasMessages} />
        </Link>

        <div className="flex shrink-0 items-center gap-1.5">
          {!hasMessages && (
            <nav aria-label="Primary" className="mr-1 hidden items-center gap-1 md:flex">
              <Link
                href="/help"
                className="inline-flex min-h-11 items-center rounded-full border border-line bg-shell px-3.5 text-caption font-medium text-ink-muted shadow-rest transition-colors duration-micro ease-ui active:bg-inset active:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent/40 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                How it works
              </Link>
              <Link
                href="/data-usage"
                className="inline-flex min-h-11 items-center rounded-full border border-line bg-shell px-3.5 text-caption font-medium text-ink-muted shadow-rest transition-colors duration-micro ease-ui active:bg-inset active:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:border-accent/40 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Data &amp; privacy
              </Link>
            </nav>
          )}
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
                  exit={{ opacity: 0, scale: 0.9, x: 6, transition: spring.snappy }}
                  style={{ transformOrigin: "right center" }}
                  whileTap={press}
                  transition={spring.snappy}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line-strong bg-shell px-3.5 text-footnote font-medium text-ink shadow-rest transition-[background-color,border-color,color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:border-edge [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <Scales aria-hidden className="size-4 text-accent" weight="bold" />
                  <span className="hidden whitespace-nowrap min-[430px]:inline">Compare</span>
                  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-accent-fill px-1.5 py-0.5 text-caption font-semibold leading-none tabular-nums text-on-accent">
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
                  exit={{ opacity: 0, scale: 0.9, x: 6, transition: spring.snappy }}
                  style={{ transformOrigin: "right center" }}
                  whileTap={press}
                  transition={spring.snappy}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line-strong bg-shell px-3.5 text-footnote font-medium text-ink shadow-rest transition-[background-color,border-color,color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:border-edge [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-line-strong bg-shell px-3.5 text-ink shadow-rest transition-[background-color,border-color,color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:border-edge [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <List aria-hidden className="size-5" weight="bold" />
              <span className="hidden whitespace-nowrap min-[430px]:inline">Settings</span>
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
            exit={{ opacity: 0, y: -4, transition: spring.snappy }}
            transition={spring.gentle}
            className="mx-auto w-full max-w-[52rem] px-5 pb-3 pt-1 sm:px-8 lg:px-12 xl:max-w-[68rem]"
          >
            <div
              ref={confirmRef}
              role="region"
              aria-label="Confirm new comparison"
              tabIndex={-1}
              className="flex flex-wrap items-center justify-between gap-3 rounded-row border border-line bg-shell px-4 py-3.5 shadow-rest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <p className="max-w-prose text-footnote text-ink-muted">
                Start a new comparison? This clears the conversation in this tab. Quotes you kept
                stay on this device.
              </p>
              <div className="flex flex-1 items-center gap-1.5 sm:flex-none">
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
                  className="ml-auto sm:ml-0"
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
        onReplayOnboarding={
          onReplayOnboarding
            ? () => {
                setMenuOpen(false);
                onReplayOnboarding();
              }
            : undefined
        }
      />
    </header>
  );
}
