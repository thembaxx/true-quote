"use client";

import { useRef, useState, type ComponentProps } from "react";
import Link from "next/link";
import { List, Plus, Scales } from "@phosphor-icons/react";
import { Brand } from "@/components/brand";
import { ConversationTools } from "@/components/ConversationTools";
import { DeskMenu } from "@/components/DeskMenu";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { Tooltip } from "@/components/ui/Tooltip";
import type { Profile } from "@/lib/profile";

const control =
  "grid size-11 place-items-center rounded-full text-ink-muted hover:bg-inset hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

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
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmNew, setConfirmNew] = useState(false);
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
      className="sticky top-0 z-40 bg-page/95 pt-[env(safe-area-inset-top)] text-ink backdrop-blur-md"
    >
      <div className="mx-auto flex min-h-14 w-full max-w-[52rem] items-center justify-between gap-2 px-4 sm:px-6">
        <Link
          href="/"
          aria-label="QuoteDesk home"
          className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Brand crowded />
        </Link>
        <div className="flex shrink-0 items-center">
          {savedCount > 0 && onCompare && (
            <Tooltip label="Compare saved quotes">
              <button
                type="button"
                onClick={onCompare}
                aria-label={`Compare ${savedCount} saved ${savedCount === 1 ? "quote" : "quotes"}`}
                className={control}
              >
                <Scales aria-hidden className="size-5" />
              </button>
            </Tooltip>
          )}
          {hasMessages && (
            <Tooltip label="New comparison">
              <button
                type="button"
                onClick={() => setConfirmNew(true)}
                aria-label="New comparison"
                aria-haspopup="dialog"
                className={control}
              >
                <Plus aria-hidden className="size-5" />
              </button>
            </Tooltip>
          )}
          <Tooltip label="History, settings and help">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open settings and history"
              aria-haspopup="dialog"
              className={control}
            >
              <List aria-hidden className="size-5" />
            </button>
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
      <DeskMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        onExitComplete={runNext}
        profile={profile}
        onProfileChange={onProfileChange}
        onReplayOnboarding={onReplayOnboarding ? () => afterClose(onReplayOnboarding) : undefined}
        conversationTools={
          conversationTools ? (
            <ConversationTools {...conversationTools} afterClose={afterClose} />
          ) : undefined
        }
      />
    </header>
  );
}
