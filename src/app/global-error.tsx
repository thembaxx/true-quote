"use client";

import { useEffect } from "react";
import { BRAND_MARK_PATH } from "@/lib/brand-mark";
import "./globals.css";

/**
 * Root error boundary covering failures inside the root layout itself.
 * Renders a self-contained recovery screen with no shared client providers
 * and never prints stack traces or conversation data.
 */
export default function GlobalError({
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
        surface: "global-error-boundary",
        code: error.name || "Error",
        digest: error.digest ?? null,
      }),
    );
  }, [error]);

  return (
    <html lang="en-ZA">
      <body className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] pt-[calc(2.5rem+env(safe-area-inset-top))] text-ink">
        <main
          role="alert"
          className="w-full max-w-xl space-y-4 rounded-sheet border border-line bg-shell p-6"
        >
          <div className="inline-flex items-center gap-2 text-ink">
            <svg viewBox="0 0 100 100" fill="none" aria-hidden="true" className="size-7 shrink-0">
              <path d={BRAND_MARK_PATH} fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
            </svg>
            <span className="font-display text-title-3 font-semibold tracking-normal">
              QuoteDesk
            </span>
          </div>
          <h1 className="text-title-2 font-semibold text-ink">
            QuoteDesk couldn&apos;t load this page
          </h1>
          <p className="text-body text-ink-muted">
            QuoteDesk hit an unexpected error loading this page. Your saved comparisons stay in this
            browser.
          </p>
          {error.digest && (
            <p className="text-footnote text-ink-muted tabular-nums">
              Error reference: {error.digest}
            </p>
          )}
          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex min-h-11 items-center rounded-control bg-accent-fill px-4 text-callout font-semibold text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Show this page again
            </button>
            <button
              type="button"
              onClick={() => window.location.assign("/app")}
              className="inline-flex min-h-11 items-center rounded-control border border-line px-4 text-callout font-medium text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Return to desk
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
