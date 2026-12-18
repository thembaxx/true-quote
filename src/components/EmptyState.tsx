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
  lastAsk,
  recent,
}: {
  ready?: boolean;
  composer: ReactNode;
  lastAsk?: string | null;
  recent?: ReactNode;
}) {
  const [category, setCategory] = useState<keyof typeof examples>("popular");
  return (
    <section className="mx-auto w-full max-w-[36rem]">
      <h1
        id="start-heading"
        className="mb-5 text-balance text-title-1 font-semibold text-ink sm:mb-7 sm:text-large-title"
      >
        What are you comparing?
      </h1>
      {composer}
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
      <div className="min-h-70">
        <div role="group" aria-label="Example comparisons" className="mt-2 divide-y divide-line">
          {examples[category].map(({ icon: Icon, prompt }) => (
            <button
              key={prompt}
              type="button"
              disabled={!ready}
              onClick={() => dispatchFillIntent(prompt)}
              className="flex min-h-14 w-full items-center gap-3 py-2 text-left text-callout font-medium text-ink transition-colors duration-micro hover:text-accent active:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Icon aria-hidden className="size-5 shrink-0 text-verify" />
              <span className="flex-1">{prompt}</span>
              <ArrowUpRight aria-hidden className="size-4 shrink-0 text-ink-subtle" />
            </button>
          ))}
        </div>
        {category === "credit" && (
          <p className="mt-2 text-footnote text-ink-muted">
            Estimates only. Your lender confirms the rate and fees.
          </p>
        )}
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
