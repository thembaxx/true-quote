import type { ReactNode } from "react";
import Link from "next/link";
import { CaretDown } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { BrandMark } from "@/components/brand";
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
    <section className="desk-welcome mx-auto w-full max-w-[37rem]">
      <div className="welcome-intro">
        <span className="welcome-mark" aria-hidden="true">
          <BrandMark tile className="size-10" />
        </span>
        <p className="welcome-kicker">Your comparison desk</p>
        <h1 id="start-heading" className="welcome-title text-balance">
          Compare costs <em>and see the catch</em>
        </h1>
      </div>
      <div className="welcome-composer">{composer}</div>
      {hasDraft ? (
        <details className="welcome-examples mt-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-control text-body font-medium">
            Show examples
            <CaretDown
              aria-hidden
              className="size-4 shrink-0 motion-safe:transition-transform duration-short ease-ui"
            />
          </summary>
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
      <p className="welcome-disclosure">
        No sign-up. Your question may be processed by{" "}
        <Link href="/data-usage" className="text-link underline underline-offset-4">
          Google Gemini or a fallback provider
        </Link>
        .
      </p>
      {recent}
    </section>
  );
}
