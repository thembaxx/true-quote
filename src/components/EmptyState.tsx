"use client";

import type { ReactNode } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { dispatchFillIntent } from "@/lib/refine-event";

const examples = [
  "Compare medical aid for my family",
  "Can I afford a car loan?",
  "Check my insurance quote",
];

export function EmptyState({
  composer,
  ready = true,
  lastAsk,
  recent,
}: {
  ready?: boolean;
  composer: ReactNode;
  lastAsk?: string | null;
  recent?: ReactNode;
}) {
  return (
    <section className="mx-auto w-full max-w-[36rem]">
      <h1
        id="start-heading"
        className="mb-5 text-balance text-title-1 font-semibold text-ink sm:mb-7 sm:text-large-title"
      >
        What are you comparing?
      </h1>
      {composer}
      <div
        role="group"
        aria-label="Example comparisons"
        className="mt-5 divide-y divide-line sm:mt-7"
      >
        {examples.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={!ready}
            onClick={() => dispatchFillIntent(prompt)}
            className="flex min-h-14 w-full items-center justify-between gap-3 py-3 text-left text-body text-ink-muted transition-colors duration-micro hover:text-accent active:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span>{prompt}</span>
            <ArrowUpRight aria-hidden className="size-4 shrink-0 text-ink-subtle" />
          </button>
        ))}
      </div>
      {lastAsk && (
        <button
          type="button"
          disabled={!ready}
          onClick={() => dispatchFillIntent(lastAsk)}
          className="mt-3 min-h-11 rounded-xs text-left text-body text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Reuse your last question
        </button>
      )}
      {recent}
    </section>
  );
}
