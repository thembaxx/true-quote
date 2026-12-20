"use client";

import { useState, type ReactNode } from "react";
import {
  ArrowClockwise,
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
import { AnimatePresence, motion } from "motion/react";
import { dispatchFillIntent } from "@/lib/refine-event";
import { press, spring } from "@/lib/motion";
import {
  AnimatedList,
  AnimatedListItem,
  EditorialReveal,
  EditorialWords,
  PointerSheen,
  useAppReducedMotion,
  usePointerSheen,
} from "./motion/primitives";
import { Segmented } from "./ui/Segmented";
import { RecentIntentNudge } from "./RecentIntentNudge";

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
  const reduce = useAppReducedMotion();
  const sheen = usePointerSheen();

  return (
    <section className="mx-auto w-full max-w-[36rem]">
      <h1
        id="start-heading"
        className="mb-5 text-balance text-title-1 font-semibold text-ink sm:mb-7 sm:text-large-title"
      >
        <EditorialWords text="What are you comparing?" />
      </h1>
      <EditorialReveal delay={0.08}>{composer}</EditorialReveal>
      <EditorialReveal delay={0.1}>
        <RecentIntentNudge />
      </EditorialReveal>
      <EditorialReveal delay={0.12}>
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
      </EditorialReveal>
      <div className="min-h-70">
        <div
          {...sheen}
          data-sheen-host=""
          className="relative mt-2.5 overflow-hidden rounded-card border border-line/80 bg-shell/90 p-1.5"
        >
          <PointerSheen />
          <AnimatePresence mode="popLayout" initial={false}>
            <AnimatedList
              key={category}
              stagger={0.035}
              role="group"
              aria-label="Example comparisons"
              className="relative z-10 divide-y divide-line/60"
            >
              {examples[category].map(({ icon: Icon, prompt }) => (
                <AnimatedListItem key={prompt}>
                  <motion.button
                    type="button"
                    disabled={!ready}
                    whileTap={!ready || reduce ? undefined : press}
                    transition={spring.snappy}
                    onClick={() => dispatchFillIntent(prompt)}
                    className="group flex min-h-14 w-full items-center gap-3 rounded-row px-2.5 py-2 text-left text-callout font-medium text-ink transition-colors duration-micro ease-ui active:bg-inset disabled:opacity-60 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/75 [@media(hover:hover)_and_(pointer:fine)]:hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                  >
                    <span
                      aria-hidden
                      className="grid size-9 shrink-0 place-items-center rounded-control bg-inset text-ink-muted transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:bg-accent-soft [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-accent"
                    >
                      <Icon className="size-4.5" weight="regular" />
                    </span>
                    <span className="flex-1 text-pretty">{prompt}</span>
                    <ArrowUpRight
                      aria-hidden
                      weight="bold"
                      className="size-4 shrink-0 text-ink-subtle motion-safe:transition-transform motion-safe:duration-micro motion-safe:ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:translate-x-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:-translate-y-0.5 [@media(hover:hover)_and_(pointer:fine)]:group-hover:text-accent"
                    />
                  </motion.button>
                </AnimatedListItem>
              ))}
            </AnimatedList>
          </AnimatePresence>
        </div>
        {category === "credit" && (
          <p className="mt-2.5 px-1 text-footnote text-ink-muted">
            Estimates only. Your lender confirms the rate and fees.
          </p>
        )}
      </div>
      {lastAsk && (
        <motion.button
          type="button"
          disabled={!ready}
          whileTap={!ready || reduce ? undefined : press}
          transition={spring.snappy}
          onClick={() => dispatchFillIntent(lastAsk)}
          className="group mt-3 inline-flex min-h-11 items-center gap-2 rounded-control px-2.5 text-left text-callout font-medium text-accent transition-colors duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-soft/60 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowClockwise
            aria-hidden
            className="size-4 shrink-0 motion-safe:transition-transform motion-safe:duration-micro motion-safe:ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:-rotate-45"
          />
          <span>Reuse your last question</span>
        </motion.button>
      )}
      {recent}
    </section>
  );
}
