"use client";

import Link from "next/link";
import { Plus } from "@phosphor-icons/react";
import { Brand } from "@/components/brand";
import { ThemeSwitch } from "@/components/theme-switch";

/**
 * One chrome for the desk at every width: the wordmark on the left, and on the
 * right only the theme switch and, once there is something to clear, a new
 * comparison. Everything else lives in the conversation.
 */
export function DeskHeader({
  onNewComparison,
  hasMessages = false,
}: {
  onNewComparison: () => void;
  hasMessages?: boolean;
}) {
  return (
    <header className="sticky top-0 z-40 bg-canvas/88 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-[86rem] items-center justify-between gap-3 px-4 sm:px-8">
        <Link
          href="/"
          aria-label="True Quote home"
          className="inline-flex min-h-11 items-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <Brand />
        </Link>

        <div className="flex shrink-0 items-center gap-1">
          {hasMessages && (
            <button
              type="button"
              onClick={onNewComparison}
              aria-label="New comparison"
              title="New comparison"
              className="inline-flex size-11 items-center justify-center rounded-full text-ink-muted transition-colors duration-short hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Plus aria-hidden className="size-5" weight="bold" />
            </button>
          )}
          <ThemeSwitch className="size-11" />
        </div>
      </div>
    </header>
  );
}
