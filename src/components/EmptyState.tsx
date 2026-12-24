import type { ReactNode } from "react";
import Link from "next/link";
import { NewChatSuggestions } from "./NewChatSuggestions";

export function EmptyState({
  composer,
  ready = true,
  recent,
}: {
  ready?: boolean;
  composer: ReactNode;
  recent?: ReactNode;
}) {
  return (
    <section className="desk-welcome mx-auto w-full max-w-[34rem]">
      <div className="welcome-intro">
        <h1 id="start-heading" className="welcome-title text-balance">
          What do you want to compare?
        </h1>
      </div>
      <NewChatSuggestions ready={ready} />
      <div className="welcome-composer">{composer}</div>
      <p className="mt-4 px-1 text-callout text-ink-muted">
        Holding a January medical aid renewal letter?{" "}
        <Link
          href="/renewal"
          className="rounded-mini font-medium text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Check your renewal
        </Link>
        .
      </p>
      <p className="mt-2 px-1 text-caption text-ink-muted">
        No sign-up. Contact stays optional. Every rand names the table it came from.
      </p>
      {recent}
    </section>
  );
}
