"use client";

import { useRef, useState, type ComponentProps } from "react";
import Link from "next/link";
import { ClockCounterClockwise, List, Plus, Scales } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { Brand, Wordmark } from "@/components/brand";
import { ConversationTools } from "@/components/ConversationTools";
import { ComparisonLibrary } from "@/components/ComparisonLibrary";
import { DeskMenu } from "@/components/DeskMenu";
import { NotificationBell } from "@/components/NotificationBell";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { Tooltip } from "@/components/ui/Tooltip";
import { press, spring } from "@/lib/motion";
import type { Profile } from "@/lib/profile";

const control =
  "grid size-11 place-items-center rounded-full text-ink transition-colors duration-micro ease-ui active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function DeskHeader({
  onNewComparison,
  hasMessages = false,
  savedCount = 0,
  onCompare,
  profile,
  onProfileChange,
  onReplayOnboarding,
  conversationTools,
}: {
  onNewComparison: () => void;
  hasMessages?: boolean;
  savedCount?: number;
  onCompare?: () => void;
  profile: Profile;
  onProfileChange: (profile: Profile) => void;
  onReplayOnboarding?: () => void;
  conversationTools?: Omit<ComponentProps<typeof ConversationTools>, "afterClose">;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const reduce = useAppReducedMotion();
  const next = useRef<(() => void) | null>(null);
  function afterClose(action: () => void) {
    next.current = action;
    setMenuOpen(false);
  }
  function runNext() {
    const action = next.current;
    next.current = null;
    action?.();
  }

  return (
    <header
      data-material="chrome"
      className={`sticky top-0 z-40 border-b bg-page/95 pt-[env(safe-area-inset-top)] text-ink backdrop-blur-md transition-colors duration-short ease-ui ${
        hasMessages ? "border-line/70" : "border-transparent"
      }`}
    >
      <div className="mx-auto flex min-h-14 w-full max-w-[52rem] items-center justify-between gap-2 px-4 sm:px-6">
        <Link
          href="/"
          aria-label="QuoteDesk home"
          className="group inline-flex min-h-11 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {hasMessages ? <Brand crowded /> : <Wordmark className="text-title-3" />}
        </Link>
        <div
          className={`flex shrink-0 items-center gap-0.5 ${
            hasMessages
              ? "rounded-full border border-line/70 bg-shell/90 p-0.5 shadow-rest"
              : "gap-1"
          }`}
        >
          {!hasMessages && (
            <Tooltip label="Comparison history">
              <motion.button
                type="button"
                aria-label="Open comparison history"
                aria-haspopup="dialog"
                onClick={() => setHistoryOpen(true)}
                whileTap={reduce ? undefined : press}
                transition={spring.snappy}
                className={control}
              >
                <ClockCounterClockwise aria-hidden className="size-5" />
              </motion.button>
            </Tooltip>
          )}
          {savedCount > 0 && onCompare && (
            <Tooltip label="Compare saved quotes">
              <motion.button
                type="button"
                onClick={onCompare}
                whileTap={reduce ? undefined : press}
                transition={spring.snappy}
                aria-label={`Compare ${savedCount} saved ${savedCount === 1 ? "quote" : "quotes"}`}
                className="inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-line/80 bg-shell px-3 text-ink transition-colors duration-micro ease-ui active:bg-inset [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Scales aria-hidden className="size-4.5" />
                <span aria-hidden className="text-caption font-semibold tabular-nums">
                  {savedCount}
                </span>
              </motion.button>
            </Tooltip>
          )}
          {hasMessages && (
            <Tooltip label="New comparison">
              <motion.button
                type="button"
                onClick={() => setConfirmNew(true)}
                whileTap={reduce ? undefined : press}
                transition={spring.snappy}
                aria-label="New comparison"
                aria-haspopup="dialog"
                className={`group ${control}`}
              >
                <Plus
                  aria-hidden
                  className="size-5 motion-safe:transition-transform motion-safe:duration-micro motion-safe:ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:rotate-90"
                />
              </motion.button>
            </Tooltip>
          )}
          <NotificationBell />
          <Tooltip label="History, settings and help">
            <motion.button
              type="button"
              onClick={() => setMenuOpen(true)}
              whileTap={reduce ? undefined : press}
              transition={spring.snappy}
              aria-label="Open settings and history"
              aria-haspopup="dialog"
              className={control}
            >
              <List aria-hidden className="size-5" />
            </motion.button>
          </Tooltip>
        </div>
      </div>
      <Sheet open={confirmNew} onClose={() => setConfirmNew(false)} title="Start a new comparison?">
        <p className="text-body text-ink-muted">
          Start a fresh conversation in this tab. Quotes you kept stay on this device.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmNew(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              setConfirmNew(false);
              onNewComparison();
            }}
          >
            Start new
          </Button>
        </div>
      </Sheet>
      <Sheet
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="Comparison history"
        sidebar
      >
        <ComparisonLibrary onReturn={() => setHistoryOpen(false)} />
      </Sheet>
      <DeskMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onExitComplete={runNext}
        onSettings={() => {
          setMenuOpen(false);
          setSettingsOpen(true);
        }}
        profile={profile}
        onProfileChange={onProfileChange}
        onReplayOnboarding={onReplayOnboarding ? () => afterClose(onReplayOnboarding) : undefined}
        conversationTools={
          conversationTools ? (
            <ConversationTools {...conversationTools} afterClose={afterClose} />
          ) : undefined
        }
      />
      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </header>
  );
}
