"use client";

import type { CSSProperties, ReactNode } from "react";
import { ArrowUpRight, Car, HandCoins, Heartbeat, Lock, Receipt, ShieldCheck } from "@phosphor-icons/react";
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
    Icon: Heartbeat,
  },
  {
    label: "Car cover",
    title: "A R380 000 car",
    meta: "Age 31 · comprehensive cover",
    price: carFrom ? formatZar(carFrom.monthlyPremiumZar) : "R746",
    catchLine: carFrom?.finePrintCatch ?? "The excess applies to each claim.",
    prompt:
      "Compare car insurance for a R380 000 car in Cape Town. I am 31 and want comprehensive cover.",
    Icon: Car,
  },
  {
    label: "Personal loan",
    title: "R50 000 over 36 months",
    meta: "The instalment and the real cost",
    price: creditFrom ? formatZar(creditFrom.monthlyTotalZar) : "R1 798",
    catchLine: creditFrom?.finePrintCatch ?? "Final rates depend on affordability.",
    prompt:
      "Compare personal loans for R50 000 over 36 months. Show the real cost of credit.",
    Icon: HandCoins,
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
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: ease.out }}
      className="relative isolate flex w-full flex-col"
    >
      <div aria-hidden className="hero-orb" />
      <div className="flex flex-col items-center pb-10 pt-8 text-center sm:pb-14 sm:pt-14 lg:pt-16">
        <p className="font-mono text-micro uppercase tracking-[0.16em] text-accent">
          The quote desk
        </p>
        <h1
          id="start-heading"
          aria-label="What are we comparing?"
          className="mt-4 max-w-[16ch] text-balance text-[clamp(2.4rem,6.2vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.025em] text-ink"
        >
          <span className="hero-word">
            <span style={{ "--word": 0 } as CSSProperties}>What</span>
          </span>{" "}
          <span className="hero-word">
            <span style={{ "--word": 1 } as CSSProperties}>are</span>
          </span>{" "}
          <span className="hero-word">
            <span style={{ "--word": 2 } as CSSProperties}>we</span>
          </span>{" "}
          <span className="hero-word">
            <span style={{ "--word": 3 } as CSSProperties}>
              <em className="italic text-accent">comparing?</em>
            </span>
          </span>
        </h1>
        <p className="mt-4 max-w-[46ch] text-pretty text-[1.0625rem] leading-relaxed text-ink-muted">
          One sentence is enough. It comes back with the rate-table line, the catch and the
          receipt.
        </p>
        <div className="mt-7 w-full max-w-[640px] text-left">{composer}</div>

        <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 text-caption text-ink-muted">
          <li className="inline-flex items-center gap-1.5">
            <Receipt aria-hidden className="size-4 text-accent" />
            A source line on every figure
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Lock aria-hidden className="size-4 text-accent" />
            No account or phone number
          </li>
          <li className="inline-flex items-center gap-1.5">
            <ShieldCheck aria-hidden className="size-4 text-accent" weight="fill" />
            One callback, only if you ask
          </li>
        </ul>
      </div>

      <div className="mx-auto w-full max-w-[1000px]">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-mono text-micro uppercase tracking-[0.12em] text-ink-subtle">
            Or start with a real question
          </h2>
          <p className="hidden text-caption text-ink-subtle sm:block">
            Every figure comes from the app&apos;s own rate tables.
          </p>
        </div>

        <div className="mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible">
          {STARTERS.map((starter, index) => (
            <motion.button
              key={starter.label}
              type="button"
              onClick={() => onPick(starter.prompt)}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring.gentle, delay: 0.18 + index * (STAGGER_MS / 1000) }}
              whileTap={{ scale: 0.995 }}
              data-spotlight=""
              className="spotlight group flex min-h-[240px] w-[86%] max-w-[300px] shrink-0 snap-start flex-col items-start rounded-card border border-line bg-surface p-5 text-left shadow-rest transition-[border-color,box-shadow,transform] duration-short ease-ui hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-lift focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-auto sm:max-w-none"
            >
              <span className="flex w-full items-center justify-between gap-3">
                <span className="grid size-9 place-items-center rounded-[0.7rem] bg-accent-soft text-accent">
                  <starter.Icon aria-hidden className="size-[18px]" />
                </span>
                <span className="font-mono text-micro uppercase tracking-[0.08em] text-ink-subtle">
                  {starter.label}
                </span>
              </span>
              <span className="mt-4 font-serif text-[1.25rem] font-semibold leading-tight text-ink">
                {starter.title}
              </span>
              <span className="mt-1 text-caption text-ink-muted">{starter.meta}</span>
              <span className="mt-4 flex items-baseline gap-1.5">
                <span className="figure text-[1.65rem] text-ink">{starter.price}</span>
                <span className="font-mono text-micro uppercase text-ink-subtle">/ month</span>
              </span>
              <span className="mt-4 w-full rounded-r-[8px] border-l-[2px] border-warn bg-warn-soft/60 px-2.5 py-2">
                <span className="block text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-warn">
                  The catch
                </span>
                <span className="mt-1 line-clamp-2 block text-[0.8125rem] leading-snug text-ink">
                  {starter.catchLine}
                </span>
              </span>
              <span className="mt-auto inline-flex items-center gap-1 self-end pt-4 text-caption font-semibold text-ink-muted transition-colors duration-short group-hover:text-accent">
                Compare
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
