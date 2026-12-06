"use client";

import type { ReactNode } from "react";
import { ArrowUpRight, Lock, Receipt, ShieldCheck } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Tru } from "@/components/brand";
import { formatZar } from "@/lib/engine/money";
import { searchMedical } from "@/lib/engine/medical";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchCredit } from "@/lib/engine/credit";
import { ease, spring, STAGGER_MS } from "@/lib/motion";

const medicalFrom = searchMedical({
  mainMemberAge: 40,
  children: 2,
  maxMonthlyBudgetZar: 3_500,
}).options[0];

const carFrom = searchInsurance({
  product: "car",
  sumInsuredZar: 380_000,
  ageYears: 31,
}).quotes[0];

const creditFrom = searchCredit({ principalZar: 50_000, termMonths: 36 }).options[0];

const STARTERS = [
  {
    label: "Medical aid",
    title: "Family of three",
    meta: "Two children · R3 500 a month",
    price: medicalFrom ? formatZar(medicalFrom.monthlyPremiumZar) : "R2 040",
    catchLine: medicalFrom?.finePrintCatch ?? "Scheme rules and waiting periods apply.",
    prompt:
      "Compare medical aid for a 40-year-old with two children. Budget R3 500 a month.",
  },
  {
    label: "Car cover",
    title: "A R380 000 car",
    meta: "Age 31 · comprehensive cover",
    price: carFrom ? formatZar(carFrom.monthlyPremiumZar) : "R746",
    catchLine: carFrom?.finePrintCatch ?? "The excess applies to each claim.",
    prompt:
      "Compare car insurance for a R380 000 car in Cape Town. I am 31 and want comprehensive cover.",
  },
  {
    label: "Personal loan",
    title: "R50 000 over 36 months",
    meta: "Show the instalment and the real cost",
    price: creditFrom ? formatZar(creditFrom.monthlyTotalZar) : "R1 798",
    catchLine: creditFrom?.finePrintCatch ?? "Final rates depend on affordability.",
    prompt:
      "Compare personal loans for R50 000 over 36 months. Show the real cost of credit.",
  },
] as const;

/**
 * The first run: one question, one composer, three real questions the engines
 * can price. The composer is inline here and docks to the bottom after send.
 */
export function EmptyState({
  onPick,
  composer,
}: {
  onPick: (prompt: string) => void;
  composer: ReactNode;
}) {
  return (
    <motion.section
      aria-labelledby="start-heading"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: ease.out }}
      className="flex w-full flex-col"
    >
      <div className="flex min-h-[58dvh] flex-col items-center justify-center py-8 text-center sm:min-h-[54dvh]">
        <Tru className="size-20" bob />
        <h1
          id="start-heading"
          className="mt-5 max-w-[17ch] text-balance text-large-title font-semibold text-ink"
        >
          What are we comparing?
        </h1>
        <p className="mt-3 max-w-[44ch] text-pretty text-body text-ink-muted">
          One sentence is enough. I&apos;ll bring the rate tables, the catch and the receipt.
        </p>
        <div className="mt-6 w-full max-w-[640px] text-left">{composer}</div>
      </div>

      <div className="mx-auto w-full max-w-[1000px]">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-title-2 font-semibold text-ink">Start with a real question.</h2>
          <p className="hidden text-caption text-ink-subtle sm:block">Every figure comes from the app&apos;s own rate tables.</p>
        </div>

        <div className="mt-3 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible">
          {STARTERS.map((starter, index) => (
            <motion.button
              key={starter.label}
              type="button"
              onClick={() => onPick(starter.prompt)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring.gentle, delay: index * (STAGGER_MS / 1000) }}
              whileTap={{ scale: 0.995 }}
              className="group flex min-h-[190px] w-[86%] shrink-0 snap-start flex-col items-start rounded-card border border-line bg-surface p-5 text-left shadow-rest transition-[border-color,box-shadow] duration-short ease-ui hover:border-accent/40 hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-auto"
            >
              <span className="flex w-full items-center justify-between gap-3">
                <span className="font-mono text-micro uppercase text-ink-subtle">{starter.label}</span>
                <span className="inline-flex items-center gap-1 text-caption font-semibold text-ink-muted transition-colors duration-short group-hover:text-accent">
                  <span className="hidden lg:inline">Compare this</span>
                  <ArrowUpRight aria-hidden className="size-3.5" weight="bold" />
                </span>
              </span>
              <span className="mt-2 text-title-3 font-semibold text-ink">{starter.title}</span>
              <span className="mt-1 text-caption text-ink-muted">{starter.meta}</span>
              <span className="mt-4 flex items-baseline gap-1.5">
                <span className="figure text-figure text-ink">{starter.price}</span>
                <span className="font-mono text-micro uppercase text-ink-subtle">/ month</span>
              </span>
              <span className="mt-3 flex flex-col gap-1">
                <span className="font-mono text-micro uppercase text-warn">The catch</span>
                <span className="text-callout leading-relaxed text-ink">{starter.catchLine}</span>
              </span>
            </motion.button>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-line pt-4 text-footnote text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <Receipt aria-hidden className="size-4 text-ink-subtle" />
            A source line on every figure
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock aria-hidden className="size-4 text-ink-subtle" />
            No account, no phone number to compare
          </span>
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck aria-hidden className="size-4 text-verify" weight="fill" />
            One callback, only if you ask
          </span>
        </div>
      </div>
    </motion.section>
  );
}
