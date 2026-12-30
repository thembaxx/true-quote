"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { List } from "@phosphor-icons/react/dist/csr/List";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { Scales } from "@phosphor-icons/react/dist/csr/Scales";
import { AnimatePresence, motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { Brand } from "@/components/brand";
import { ConversationTools } from "@/components/ConversationTools";
import { DeskMenu } from "@/components/DeskMenu";
import { NotificationBell } from "@/components/NotificationBell";
import { Button } from "@/components/ui/Button";
import { ScrollProgressBar } from "@/components/ui/ScrollProgressBar";
import { Sheet } from "@/components/ui/Sheet";
import { Tooltip } from "@/components/ui/Tooltip";
import { duration, ease, press, spring } from "@/lib/motion";
import type { Profile } from "@/lib/profile";

// Settings is only opened from the menu; keeping the drawer and its install
// and voice controls out of the initial /app chunk protects first paint.
const SettingsDrawer = dynamic(
  () => import("@/components/SettingsDrawer").then((module) => module.SettingsDrawer),
  { ssr: false, loading: () => null },
);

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
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [condensedTitle, setCondensedTitle] = useState("");
  const reduce = useAppReducedMotion();
  const next = useRef<(() => void) | null>(null);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 8);
      if (!hasMessages || y <= 32) {
        setCondensedTitle("");
        return;
      }
      const headings = document.querySelectorAll<HTMLElement>(
        "[data-answer-comparison] .quote-section-title, [data-answer-comparison] h2",
      );
      let current = "";
      for (const node of headings) {
        const rect = node.getBoundingClientRect();
        if (rect.height > 0 && rect.top < 64 && node.textContent) {
          current = node.dataset.scrollTitle ?? node.textContent.trim();
        }
      }
      setCondensedTitle(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [hasMessages]);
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
      className={`desk-header-vt sticky top-0 z-40 border-b bg-page/75 pt-[env(safe-area-inset-top)] text-ink backdrop-blur-xl saturate-150 transition-colors duration-short ease-ui ${
        hasMessages && scrolled ? "border-line/70" : "border-transparent"
      }`}
    >
      <div className="mx-auto flex min-h-14 w-full max-w-[52rem] flex-wrap items-center justify-between gap-2 px-5 sm:px-6">
        <Link
          href="/"
          aria-label="QuoteDesk home"
          className="group inline-flex min-h-11 shrink-0 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Brand
            crowded={hasMessages || savedCount > 0}
            compactTitle={Boolean(hasMessages && scrolled && condensedTitle)}
          />
        </Link>
        <div className="min-w-0 flex-1 overflow-hidden px-1 sm:hidden">
          <AnimatePresence initial={false} mode="wait">
            {hasMessages && scrolled && condensedTitle && (
              <motion.span
                key={condensedTitle}
                data-header-condensed-title=""
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: reduce ? 0 : duration.micro, ease: ease.out }}
                className="block truncate text-center text-callout font-semibold tracking-normal text-ink"
              >
                {condensedTitle}
              </motion.span>
            )}
          </AnimatePresence>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-1">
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
              ref={menuTrigger}
              onClick={() => setMenuOpen(true)}
              whileTap={reduce ? undefined : press}
              transition={spring.snappy}
              aria-label="Open settings and history"
              aria-haspopup="dialog"
              className={control + " border border-line bg-shell"}
            >
              <List aria-hidden className="size-6" />
            </motion.button>
          </Tooltip>
        </div>
      </div>
      <ScrollProgressBar visible={hasMessages && scrolled} />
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
      <DeskMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onExitComplete={runNext}
        onSettings={() => afterClose(() => setSettingsOpen(true))}
        profile={profile}
        onProfileChange={onProfileChange}
        onReplayOnboarding={onReplayOnboarding ? () => afterClose(onReplayOnboarding) : undefined}
        conversationTools={
          conversationTools ? (
            <ConversationTools {...conversationTools} afterClose={afterClose} />
          ) : undefined
        }
      />
      <SettingsDrawer
        returnFocus={() => menuTrigger.current}
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </header>
  );
}
