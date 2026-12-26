import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { NewChatSuggestions } from "./NewChatSuggestions";

/**
 * Whether the desk is in the December-January medical aid renewal season.
 * Callers can override it so the off-season entry stays testable year-round.
 */
export function isRenewalSeason(now: Date = new Date()): boolean {
  const month = now.getMonth();
  return month === 11 || month === 0;
}

export function EmptyState({
  composer,
  ready = true,
  recent,
  hasDraft = false,
  renewalSeason,
}: {
  ready?: boolean;
  hasDraft?: boolean;
  composer: ReactNode;
  recent?: ReactNode;
  /** Defaults to the current calendar month: December and January lead with renewal. */
  renewalSeason?: boolean;
}) {
  const seasonal = renewalSeason ?? isRenewalSeason();
  return (
    <section className="desk-welcome mx-auto w-full max-w-[34rem]">
      <div className="welcome-intro">
        <h1 id="start-heading" className="welcome-title text-balance">
          Compare costs and see the catch
        </h1>
      </div>
      <div className="welcome-composer">{composer}</div>
      <p className="mt-5 text-center text-base text-balance text-ink-muted">
        No sign-up. Your question may be processed by{" "}
        <Link href="/data-usage" className="text-link underline underline-offset-4">
          Google Gemini or a fallback provider
        </Link>
        .
      </p>
      {hasDraft ? (
        <details>
          <summary className="min-h-11 cursor-pointer py-3 text-body">Show examples</summary>
          <NewChatSuggestions ready={ready} append />
        </details>
      ) : (
        <NewChatSuggestions ready={ready} />
      )}
      {seasonal && !hasDraft && (
        <div data-renewal-entry className="mt-2 text-center">
          <Link
            href="/renewal?from=desk"
            className="group inline-flex min-h-11 items-center gap-1 rounded-mini font-semibold text-link focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Check your medical aid renewal
            <ArrowRight
              aria-hidden
              className="size-4 motion-safe:transition-transform group-active:translate-x-0.5 [@media(hover:hover)]:group-hover:translate-x-0.5"
            />
          </Link>
        </div>
      )}
      {recent}
    </section>
  );
}
