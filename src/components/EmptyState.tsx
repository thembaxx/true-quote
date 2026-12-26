import type { ReactNode } from "react";
import Link from "next/link";
import { NewChatSuggestions } from "./NewChatSuggestions";

const DATA_USAGE_LINK =
  "rounded-mini font-semibold text-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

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
      <div className="welcome-composer">{composer}</div>
      <NewChatSuggestions ready={ready} />
      <p className="mt-4 text-center text-subhead text-balance text-secondary-label">
        No sign-up. Your question is processed by{" "}
        <Link href="/data-usage" className={DATA_USAGE_LINK}>
          Google Gemini
        </Link>
        .
      </p>
      {seasonal && (
        <div data-renewal-entry className="welcome-renewal">
          <Link
            href="/renewal?from=desk"
            className="inline-flex min-h-11 items-center rounded-mini px-2 text-subhead font-semibold text-accent underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Check your 2027 medical aid renewal
          </Link>
        </div>
      )}
      {recent}
    </section>
  );
}
