import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/ssr";
import { NewChatSuggestions } from "./NewChatSuggestions";

const renewalLinkClass =
  "rounded-mini font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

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
  renewalSeason,
}: {
  ready?: boolean;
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
          What do you want to compare?
        </h1>
      </div>
      {seasonal && (
        <div
          data-renewal-entry
          className="mx-auto mb-4 mt-5 w-full rounded-card border border-line/80 bg-shell px-4 py-4 text-left shadow-rest"
        >
          <p className="text-caption font-semibold uppercase tracking-normal text-ink-muted">
            January medical aid renewal?
          </p>
          <p className="mt-1 text-body text-ink">
            Check what the published 2027 tables say your household will pay, with the catch first.
          </p>
          <Link
            href="/renewal?from=desk"
            className="group mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-inset px-4 text-footnote font-semibold text-ink transition-[transform,background-color] duration-micro ease-ui active:scale-[0.98] active:bg-line/70 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-line/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Check your renewal
            <ArrowRight
              aria-hidden
              className="size-4 shrink-0 transition-transform duration-micro ease-ui group-active:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5"
            />
          </Link>
        </div>
      )}
      <NewChatSuggestions ready={ready} />
      <div className="welcome-composer">{composer}</div>
      {!seasonal && (
        <p className="mt-4 px-1 text-callout text-ink-muted">
          Holding a January medical aid renewal letter?{" "}
          <Link href="/renewal?from=desk" className={renewalLinkClass}>
            Check your renewal
          </Link>
          .
        </p>
      )}
      <p className="mt-2 px-1 text-caption text-ink-muted">
        No sign-up. Contact stays optional. Every rand names the table it came from.
      </p>
      {recent}
    </section>
  );
}
