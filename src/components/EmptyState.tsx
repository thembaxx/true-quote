"use client";

import type { ReactNode } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { motion } from "motion/react";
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
    meta: "The instalment and the real cost",
    price: creditFrom ? formatZar(creditFrom.monthlyTotalZar) : "R1 798",
    catchLine: creditFrom?.finePrintCatch ?? "Final rates depend on affordability.",
    prompt:
      "Compare personal loans for R50 000 over 36 months. Show the real cost of credit.",
  },
] as const;

const MOVES = [
  {
    title: "Ask in one sentence.",
    body: "Medical aid for two children, or a car worth R380 000. No questionnaire.",
  },
  {
    title: "The rate table answers.",
    body: "Premium, catch and source line, re-derived from the same table row.",
  },
  {
    title: "Keep the record, or don't.",
    body: "Save a dated reference. A callback is opt-in and off by default.",
  },
];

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
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: ease.out }}
      className="w-full"
    >
      <div className="grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-subtle">
            <span aria-hidden className="h-px w-6 bg-line-strong" />
            The quote desk · 2025 rates
          </p>

          <h1
            id="start-heading"
            className="mt-5 max-w-[16ch] text-balance font-serif text-[clamp(2.75rem,5.2vw,4.75rem)] font-medium leading-[0.98] tracking-[-0.04em] text-ink"
          >
            What are we <em className="italic">comparing?</em>
          </h1>

          <p className="mt-5 max-w-[46ch] text-pretty text-[1.0625rem] leading-relaxed text-ink-muted">
            One sentence is enough. It comes back with the rate-table line, the catch and the
            receipt.
          </p>

          <div className="mt-7 max-w-[620px]">{composer}</div>
        </div>

        <aside className="border-t border-line pt-5 lg:col-span-4 lg:col-start-9 lg:pt-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
            How a turn works
          </p>
          <ol className="mt-5">
            {MOVES.map((move, index) => (
              <li key={move.title} className="grid grid-cols-[1.75rem_1fr] gap-2 border-t border-line py-4 last:border-b">
                <span className="font-mono text-[10px] tracking-[0.08em] text-ink-subtle">
                  0{index + 1}
                </span>
                <div>
                  <p className="font-serif text-[1.0625rem] font-medium leading-snug tracking-[-0.01em] text-ink">
                    {move.title}
                  </p>
                  <p className="mt-1 text-footnote leading-relaxed text-ink-muted">{move.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 font-mono text-[10px] uppercase leading-relaxed tracking-[0.1em] text-ink-subtle">
            No account · no phone number
          </p>
        </aside>
      </div>

      <div className="mt-14 lg:mt-20">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
            Or start with a real question
          </h2>
          <p className="hidden text-caption text-ink-subtle sm:block">
            Every figure comes from the app&apos;s own rate tables.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 border-t border-line md:grid-cols-3">
          {STARTERS.map((starter, index) => (
            <motion.button
              key={starter.label}
              type="button"
              onClick={() => onPick(starter.prompt)}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring.gentle, delay: 0.14 + index * (STAGGER_MS / 1000) }}
              whileTap={{ scale: 0.995 }}
              className="group flex min-h-[280px] flex-col items-start border-b border-line py-5 text-left transition-colors duration-short hover:bg-surface/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent md:border-b-0 md:border-r md:px-6 md:py-6 md:first:pl-0 md:last:border-r-0 md:last:pr-0"
            >
              <span className="flex w-full items-baseline justify-between gap-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
                  {starter.label}
                </span>
                <span aria-hidden className="font-mono text-[10px] tracking-[0.08em] text-ink-subtle">
                  0{index + 1}
                </span>
              </span>

              <span className="mt-4 font-serif text-[1.375rem] font-medium leading-tight tracking-[-0.02em] text-ink">
                {starter.title}
              </span>
              <span className="mt-1 text-caption text-ink-muted">{starter.meta}</span>

              <span className="mt-4 flex items-baseline gap-2">
                <span className="figure text-[1.6rem] text-ink">{starter.price}</span>
                <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-subtle">
                  / month
                </span>
              </span>

              <span className="mt-4 block w-full border-l-2 border-warn pl-3">
                <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-warn">
                  The catch
                </span>
                <span className="mt-1 line-clamp-3 block text-[1rem] leading-[1.5] text-ink">
                  {starter.catchLine}
                </span>
              </span>

              <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-caption font-semibold text-ink-muted transition-colors duration-short group-hover:text-accent">
                Start this comparison
                <ArrowUpRight
                  aria-hidden
                  className="size-3.5 transition-transform duration-short group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  weight="bold"
                />
              </span>
            </motion.button>
          ))}
        </div>
      </div>
    </motion.section>
  );
}
