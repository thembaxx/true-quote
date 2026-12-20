"use client";

import { ArrowClockwise } from "@phosphor-icons/react";
import { dispatchFillIntent } from "@/lib/refine-event";
import { useLastIntent } from "@/lib/last-intent";

/**
 * Opt-in, local-only personalization: surfaces the person's last ask as a
 * one-tap chip on the empty desk. Nothing is sent anywhere; the value lives
 * in localStorage and contact is never involved.
 */
export function RecentIntentNudge() {
  const last = useLastIntent();
  if (!last) return null;
  return (
    <button
      type="button"
      onClick={() => dispatchFillIntent(last.question)}
      className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-shell px-4 text-body text-accent transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-soft"
    >
      <ArrowClockwise aria-hidden className="size-4" weight="bold" />
      Continue: {last.question}
    </button>
  );
}
