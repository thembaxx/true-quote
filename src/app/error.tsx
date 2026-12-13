"use client";

import { useEffect } from "react";
import { ArrowClockwise, WarningCircle } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";

/**
 * Route error boundary: a render failure in one turn must not white-screen
 * the desk. The transcript survives in tab storage, so retrying here (and
 * the reload it implies) recovers the conversation; nothing unfinished is
 * presented as checked.
 */
export default function DeskError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[desk] render failed", error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-10">
      <div
        role="alert"
        className="squircle flex flex-col gap-3 rounded-sheet border border-warn/30 bg-shell px-5 py-4 shadow-link-widget"
      >
        <div className="flex flex-col gap-3 rounded-row bg-warn-soft/45 px-4 py-4">
          <span className="flex items-center gap-2 text-caption font-semibold text-warn">
            <WarningCircle aria-hidden className="size-3.5" weight="fill" />
            Run interrupted
          </span>
          <div className="flex flex-col gap-1.5">
            <h1 className="font-sans text-title-2 font-semibold text-ink">
              The quote desk hit a snag
            </h1>
            <p className="max-w-narrow text-body text-ink-muted">
              Something on this page failed to render. Your saved comparison in this tab is kept.
              Reload to pick it up again. Nothing unfinished was checked or saved.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 px-1 pb-1">
          <Button
            onClick={() => reset()}
            icon={<ArrowClockwise aria-hidden className="size-4" />}
            className="min-w-[8.5rem]"
          >
            Try again
          </Button>
        </div>
      </div>
    </main>
  );
}
