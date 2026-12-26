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
        <svg aria-hidden="true" className="welcome-cape" viewBox="0 0 240 74" fill="none">
          <circle cx="163" cy="29" r="21" fill="#ffb44e" />
          <path
            d="M17 54 52 42 63 32 75 29 80 21 138 21 142 29 148 30 159 43 177 37 187 27 192 28 198 39 223 54Z"
            fill="#78b2ef"
          />
          <path
            d="m38 54 32-13 10-20 5 11 9 3 5-9 4 12 15 6 14-13 6-10 4 8 6 1 11 13 12 3 16-19 5 1 6 11 25 15Z"
            fill="#3978ce"
          />
          <path
            d="m12 55 35-6 30-12 15 6 15 1 20 6 23-10 12 6 21-4 10-6 14 11 22 8Z"
            fill="currentColor"
          />
          <g stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M47 17q5 0 7 4 2-5 7-6M62 8q3 0 5 3 1-3 5-4" />
            <path d="M36 60h42m8 0h56m17 0h44M62 65h47m9 0h54m-83 5h43" stroke="#389bc4" />
          </g>
        </svg>
        <h1 id="start-heading" className="welcome-title text-balance">
          What do you want to <span>compare?</span>
        </h1>
      </div>
      <div className="welcome-composer">{composer}</div>
      <NewChatSuggestions ready={ready} />
      <p className="mt-5 text-center text-base text-balance text-ink-muted">
        No sign-up. Your question may be processed by{" "}
        <Link href="/data-usage" className="text-link underline underline-offset-4">
          Google Gemini or a fallback provider
        </Link>
        .
      </p>
      {seasonal && (
        <div data-renewal-entry className="mt-2 text-center">
          <Link
            href="/renewal?from=desk"
            className="group inline-flex min-h-11 items-center gap-1 rounded-mini font-semibold text-link focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Check your 2027 medical aid renewal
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
