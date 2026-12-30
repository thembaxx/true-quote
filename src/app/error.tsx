"use client";

import { useEffect } from "react";
import { ArrowClockwise } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { WarningCircle } from "@phosphor-icons/react/dist/csr/WarningCircle";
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
    console.error(
      JSON.stringify({
        level: "error",
        surface: "desk-error-boundary",
        code: error.name || "Error",
        digest: error.digest ?? null,
      }),
    );
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-[calc(2.5rem+env(safe-area-inset-top))]">
      <div role="alert" className="flex flex-col gap-3 rounded-sheet bg-shell p-5 shadow-rest">
        <div className="flex flex-col gap-3 rounded-row bg-warn-soft/45 px-4 py-4">
          <div className="flex flex-col gap-1.5">
            <h1 className="flex items-center gap-2 font-sans text-title-2 font-semibold text-ink">
              <WarningCircle aria-hidden className="size-5 text-warn" weight="fill" />
              We couldn’t show your comparison
            </h1>
            <p className="text-body text-ink-muted">Your conversation is saved in this tab.</p>
            {error.digest && (
              <p className="text-footnote text-ink-muted tabular-nums">
                Error reference: {error.digest}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 px-1 pb-1">
          <Button
            onClick={() => reset()}
            icon={<ArrowClockwise aria-hidden className="size-4" />}
            className="min-w-[8.5rem]"
          >
            Show comparison again
          </Button>
        </div>
      </div>
    </main>
  );
}
