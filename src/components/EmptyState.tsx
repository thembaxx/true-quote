"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Bank,
  Car,
  CreditCard,
  Heartbeat,
  House,
  ShieldCheck,
  Wallet,
  DeviceMobile,
  Armchair,
} from "@phosphor-icons/react";

import { dispatchFillIntent } from "@/lib/refine-event";
import { NewChatSuggestions } from "./NewChatSuggestions";
import { VoiceBloom } from "./VoiceBloom";
import { Segmented } from "./ui/Segmented";

const examples = {
  popular: [
    { icon: Heartbeat, prompt: "Compare medical aid for my family" },
    { icon: Car, prompt: "Can I afford a car loan?" },
    { icon: ShieldCheck, prompt: "Check my insurance quote" },
  ],
  credit: [
    { icon: Bank, prompt: "Compare personal loans" },
    { icon: House, prompt: "Compare home loans" },
    { icon: CreditCard, prompt: "Compare credit cards by limit" },
    { icon: Wallet, prompt: "Pay off my credit card" },
  ],
  cover: [
    { icon: Car, prompt: "Compare car insurance" },
    { icon: House, prompt: "Compare building insurance" },
    { icon: Armchair, prompt: "Compare home contents insurance" },
    { icon: ShieldCheck, prompt: "Compare life cover" },
    { icon: DeviceMobile, prompt: "Compare phone insurance" },
  ],
};

export function EmptyState({
  composer,
  ready = true,
  recent,
}: {
  ready?: boolean;
  composer: ReactNode;
  recent?: ReactNode;
}) {
  const [category, setCategory] = useState<keyof typeof examples>("popular");
  const [composerFocused, setComposerFocused] = useState(false);

  return (
    <section className="desk-welcome mx-auto w-full max-w-[34rem]">
      <div className="welcome-intro">
        <VoiceBloom />
        <h1 id="start-heading" className="welcome-title">
          <span>What are you</span> <em>comparing?</em>
        </h1>
      </div>
      <NewChatSuggestions ready={ready} suspended={composerFocused} />
      <div
        className="welcome-composer"
        onFocusCapture={() => setComposerFocused(true)}
        onBlurCapture={(event) => {
          const next = event.relatedTarget as Node | null;
          if (!next || !event.currentTarget.contains(next)) setComposerFocused(false);
        }}
      >
        {composer}
      </div>
      <Segmented<keyof typeof examples>
        label="Comparison category"
        className="entry-categories mt-5 w-full"
        value={category}
        onValueChange={setCategory}
        options={[
          { value: "popular", label: "Popular" },
          { value: "credit", label: "Credit" },
          { value: "cover", label: "Insurance" },
        ]}
      />

      <div>
        <div
          key={category}
          role="group"
          aria-label="Example comparisons"
          className="starter-list mt-3 divide-y divide-line/60 overflow-hidden rounded-card border border-line/70 bg-shell px-2 shadow-rest"
        >
          {examples[category].map(({ icon: Icon, prompt }) => (
            <div key={prompt}>
              <button
                type="button"
                disabled={!ready}
                onClick={() => dispatchFillIntent(prompt)}
                className="group flex min-h-15 w-full items-center gap-3 rounded-row px-2.5 py-2 text-left text-body font-medium text-ink transition-[color,background-color,scale] duration-micro ease-ui motion-safe:active:not-focus-visible:scale-[0.98] active:bg-inset disabled:opacity-60 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/75 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
              >
                <span
                  aria-hidden
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-inset text-ink-muted"
                >
                  <Icon className="size-5" weight="regular" />
                </span>
                <span className="flex-1 text-pretty">{prompt}</span>
                <ArrowUpRight
                  aria-hidden
                  weight="bold"
                  className="size-4 shrink-0 text-ink-subtle motion-safe:transition-transform motion-safe:duration-micro motion-safe:ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-ink"
                />
              </button>
            </div>
          ))}
        </div>
        {category === "credit" && (
          <p className="mt-2.5 px-1 text-footnote text-ink-muted">
            Estimates only. Your lender confirms the rate and fees.
          </p>
        )}
      </div>
      {recent}
    </section>
  );
}
