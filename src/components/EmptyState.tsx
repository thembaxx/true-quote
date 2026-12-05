"use client";

import { ArrowUpRight } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { searchMedical } from "@/lib/engine/medical";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchCredit } from "@/lib/engine/credit";

const EASE = [0.32, 0.72, 0, 1] as const;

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
    catchLine: medicalFrom?.finePrintCatch ?? "Scheme rules and waiting periods apply.",
    prompt:
      "Compare medical aid for a 40-year-old with two children. Budget R3 500 a month.",
  },
  {
    label: "Car cover",
    title: "A R380 000 car",
    meta: "Age 31 · comprehensive cover",
    catchLine: carFrom?.finePrintCatch ?? "The excess applies to each claim.",
    prompt:
      "Compare car insurance for a R380 000 car in Cape Town. I am 31 and want comprehensive cover.",
  },
  {
    label: "Personal loan",
    title: "R50 000 over 36 months",
    meta: "Show the instalment and the total cost",
    catchLine: creditFrom?.finePrintCatch ?? "Final rates depend on affordability.",
    prompt:
      "Compare personal loans for R50 000 over 36 months. Show the real cost of credit.",
  },
] as const;

/** First run: three real questions the engines can price, with the catch attached. */
export function EmptyState({ onPick }: { onPick: (prompt: string) => void }) {
  return (
    <motion.section
      aria-labelledby="start-heading"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: EASE }}
      className="w-full"
    >
      <div className="flex items-end justify-between gap-4">
        <h2
          id="start-heading"
          className="text-[1.35rem] font-semibold tracking-[-0.035em] text-ink"
        >
          Start with a real question.
        </h2>
        <p className="hidden max-w-[230px] text-right text-[0.8rem] leading-relaxed text-ink-muted sm:block">
          Or type your own in the box below.
        </p>
      </div>

      <div className="mt-3 divide-y divide-line border-y border-line-strong/70">
        {STARTERS.map((starter) => (
          <motion.button
            key={starter.label}
            type="button"
            onClick={() => onPick(starter.prompt)}
            whileTap={{ scale: 0.995 }}
            className="group grid w-full gap-3 py-4 text-left transition-colors duration-150 hover:bg-accent/[0.025] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent sm:grid-cols-[0.72fr_1fr_0.95fr_auto] sm:items-center sm:gap-6"
          >
            <div>
              <p className="font-mono text-caption uppercase tracking-[0.1em] text-ink-subtle">
                {starter.label}
              </p>
              <p className="mt-1 text-[1.02rem] font-semibold leading-snug tracking-[-0.025em] text-ink">
                {starter.title}
              </p>
              <p className="mt-1 text-meta text-ink-muted">{starter.meta}</p>
            </div>
            <p className="rounded-sm bg-warn-soft/70 px-2 py-1.5 text-meta leading-relaxed text-warn">
              <span className="font-semibold">Catch:</span> {starter.catchLine}
            </p>
            <span className="inline-flex min-h-11 items-center gap-2 text-control font-semibold text-ink sm:justify-self-end">
              Compare this example
              <ArrowUpRight
                aria-hidden
                className="size-4 text-ink-subtle transition-[color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
              />
            </span>
          </motion.button>
        ))}
      </div>

      <p className="mt-4 text-[0.8rem] text-ink-muted">
        No account. No phone number to compare. One callback, only if you ask.
      </p>
    </motion.section>
  );
}
