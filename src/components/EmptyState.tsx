"use client";

import {
  ArrowUpRight,
  Bank,
  CarProfile,
  FirstAid,
  LockSimple,
  PhoneSlash,
} from "@phosphor-icons/react";
import { motion } from "motion/react";
import { searchMedical } from "@/lib/engine/medical";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchCredit } from "@/lib/engine/credit";
import { formatZar } from "@/lib/engine/money";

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
    icon: FirstAid,
    label: "Medical aid",
    title: "Family of three",
    meta: "Two children · R3 500 a month",
    price: medicalFrom?.monthlyPremiumZar ?? 0,
    prompt:
      "Compare medical aid for a 40-year-old with two children. Budget R3 500 a month.",
  },
  {
    icon: CarProfile,
    label: "Car cover",
    title: "A R380 000 car",
    meta: "Age 31 · car cover",
    price: carFrom?.monthlyPremiumZar ?? 0,
    prompt:
      "Compare car insurance for a R380 000 car in Cape Town. I am 31 and want comprehensive cover.",
  },
  {
    icon: Bank,
    label: "Personal loan",
    title: "R50 000 over 36 months",
    meta: "The instalment and the real cost",
    price: creditFrom?.monthlyTotalZar ?? 0,
    prompt: "Compare personal loans for R50 000 over 36 months. Show the real cost of credit.",
  },
] as const;

/** First run: three real questions the engines can price, plus the promise behind the product. */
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
        <div>
          <h2
            id="start-heading"
            className="text-[1.35rem] font-semibold tracking-[-0.035em] text-ink"
          >
            Start with a real question.
          </h2>
        </div>
        <p className="hidden max-w-[230px] text-right text-[0.8rem] leading-relaxed text-ink-muted sm:block">
          Or type your own in the box below.
        </p>
      </div>

      <div className="mask-fade-x mask-fade-x-until-sm -mx-4 mt-3 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
        {STARTERS.map((starter, index) => {
          const Icon = starter.icon;
          return (
            <motion.button
              key={starter.label}
              type="button"
              onClick={() => onPick(starter.prompt)}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.06 + index * 0.05, ease: EASE }}
              whileTap={{ scale: 0.99 }}
              className="group flex min-h-[150px] min-w-[84%] snap-start flex-col justify-between gap-4 rounded-[1.25rem] border border-line bg-surface p-4 text-left min-[380px]:min-h-[172px] sm:min-w-0 transition-[transform,border-color,box-shadow] duration-200 ease-ui hover:-translate-y-0.5 hover:border-accent/45 hover:shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="flex items-center justify-between">
                <span className="grid size-9 place-items-center rounded-[0.7rem] bg-accent-soft text-accent">
                  <Icon className="size-4" weight="duotone" aria-hidden />
                </span>
                <ArrowUpRight
                  aria-hidden
                  className="size-4 text-ink-muted transition-[color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                />
              </span>
              <span className="block">
                <span className="block font-mono text-caption uppercase tracking-[0.1em] text-ink-muted">
                  {starter.label}
                </span>
                <span className="mt-1 block text-[1.02rem] font-semibold leading-snug tracking-[-0.025em] text-ink">
                  {starter.title}
                </span>
                <span className="mt-1.5 flex items-baseline gap-1">
                  <span className="text-caption text-ink-subtle">from</span>
                  <span className="figure text-[1.02rem] text-ink">{formatZar(starter.price)}</span>
                  <span className="text-caption text-ink-subtle">a month</span>
                </span>
                <span className="mt-1 hidden text-[0.8rem] text-ink-muted min-[380px]:block">
                  {starter.meta}
                </span>
              </span>
            </motion.button>
          );
        })}
      </div>

      <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[0.8rem] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <LockSimple aria-hidden className="size-3.5 text-verify" />
          No account
        </span>
        <span className="inline-flex items-center gap-1.5">
          <PhoneSlash aria-hidden className="size-3.5 text-verify" />
          No phone number to compare
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="size-1.5 rounded-full bg-verify" />
          One callback, only if you ask
        </span>
      </p>
    </motion.section>
  );
}
