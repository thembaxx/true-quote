import Link from "next/link";
import { ArrowUpRight, SealCheck } from "@phosphor-icons/react/dist/ssr";
import { searchMedical } from "@/lib/engine/medical";
import { searchInsurance } from "@/lib/engine/insurance";
import { searchCredit } from "@/lib/engine/credit";
import { formatZar } from "@/lib/engine/money";
import { CATEGORY_PROMPTS } from "@/lib/landing";

/**
 * The first screen is a rate board, not an illustration. Every figure is computed from
 * the same engines the assistant calls, so the landing shows the instrument working
 * before anyone types a word. Nothing here claims to be live or bound.
 */

const medical = searchMedical({
  mainMemberAge: 40,
  children: 2,
  maxMonthlyBudgetZar: 3_500,
}).options;

const car = searchInsurance({
  product: "car",
  sumInsuredZar: 380_000,
  ageYears: 31,
  maxMonthlyBudgetZar: 900,
}).quotes;

const credit = searchCredit({ principalZar: 50_000, termMonths: 36 }).options;

const cheapestMedical = medical[0];
const cheapestCar = car[0];
const cheapestCredit = credit[0];

if (!cheapestMedical || !cheapestCar || !cheapestCredit) {
  throw new Error("The landing rate board needs one row from each 2025 rate table.");
}

const ROWS = [
  {
    id: "medical",
    label: "Medical aid",
    provider: cheapestMedical.scheme,
    name: cheapestMedical.plan,
    amount: cheapestMedical.monthlyPremiumZar,
    catchLine: cheapestMedical.finePrintCatch,
    note: "Main member 40, two children · hospital plan",
    detail: `${medical.length} plans`,
    href: "/quote?q=" + encodeURIComponent(CATEGORY_PROMPTS.medical),
  },
  {
    id: "car",
    label: "Car cover",
    provider: cheapestCar.provider,
    name: cheapestCar.plan,
    amount: cheapestCar.monthlyPremiumZar,
    catchLine: cheapestCar.finePrintCatch,
    note: `R380 000 cover · excess ${formatZar(cheapestCar.excessZar)}`,
    detail: `${car.length} quotes`,
    href: "/quote?q=" + encodeURIComponent(CATEGORY_PROMPTS.car),
  },
  {
    id: "credit",
    label: "Personal loan",
    provider: cheapestCredit.lender,
    name: cheapestCredit.product,
    amount: cheapestCredit.monthlyTotalZar,
    catchLine: cheapestCredit.finePrintCatch,
    note: "R50 000 over 36 months",
    detail: `Cost of credit ${formatZar(cheapestCredit.totalCostZar)}`,
    href: "/quote?q=" + encodeURIComponent(CATEGORY_PROMPTS.credit),
  },
] as const;

export function RateBoard() {
  return (
    <aside
      aria-label="Indicative 2025 rate board"
      className="paper relative overflow-hidden rounded-[1.5rem] border border-line shadow-[0_30px_80px_-52px_rgb(22_21_15/0.42)]"
    >
      <span aria-hidden className="absolute inset-x-0 top-0 h-[2px] bg-verify/60" />

      <header className="flex items-center justify-between gap-3 border-b border-line/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <span aria-hidden className="size-1.5 rounded-full bg-verify" />
          <p className="eyebrow text-ink-subtle">Quote desk</p>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-subtle">
          2025 tables
        </span>
      </header>

      <div>
        {ROWS.map((row) => (
          <Link
            key={row.id}
            href={row.href}
            className="group flex flex-col gap-1 border-b border-line/70 px-4 py-3.5 transition-colors duration-150 ease-ui last:border-b-0 hover:bg-accent/[0.03] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
          >
            <span className="flex items-baseline justify-between gap-3">
              <span className="eyebrow text-ink-subtle">{row.label}</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ink-subtle">
                {row.detail}
              </span>
            </span>

            <span className="text-control font-semibold text-ink">
              {row.provider} {row.name}
            </span>

            <span className="block rounded-sm bg-warn-soft/70 px-2 py-1.5 text-caption leading-relaxed text-warn">
              <span className="font-semibold">Catch:</span> {row.catchLine}
            </span>

            <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <span className="text-caption text-ink-muted">{row.note}</span>
              <span className="flex items-baseline gap-1">
                <span className="figure text-[1.05rem] text-ink">{formatZar(row.amount)}</span>
                <span className="text-[10px] font-medium uppercase tracking-[0.08em] text-ink-subtle">
                  /mo
                </span>
                <ArrowUpRight
                  aria-hidden
                  className="ml-0.5 size-3.5 text-ink-subtle transition-[color,transform] duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent"
                  weight="bold"
                />
              </span>
            </span>
          </Link>
        ))}
      </div>

      <footer className="flex items-start gap-2 border-t border-line/80 bg-muted/40 px-4 py-3">
        <SealCheck aria-hidden className="mt-px size-4 shrink-0 text-verify" weight="fill" />
        <p className="text-caption leading-relaxed text-ink-subtle">
          Each row opens the rate table behind it. Indicative, not a bound quote.
        </p>
      </footer>
    </aside>
  );
}
