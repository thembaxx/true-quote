import Link from "next/link";
import { ArrowUp, CheckCircle, Receipt, SealCheck } from "@phosphor-icons/react/dist/ssr";
import { Tru } from "@/components/brand";
import { CATEGORY_PROMPTS } from "@/lib/landing";

const CHIPS = [
  { label: "Medical aid for two kids", prompt: CATEGORY_PROMPTS.medical },
  { label: "A R380 000 car", prompt: CATEGORY_PROMPTS.car },
  { label: "A R50 000 loan", prompt: CATEGORY_PROMPTS.credit },
];

/**
 * The first sentence is the product. The form is a native GET to the quote
 * desk, so it works before hydration and the question survives a reload.
 */
export function Hero() {
  return (
    <section className="pb-14 pt-10 sm:pb-20 sm:pt-16">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="relative mx-auto max-w-[820px] text-center">
          <Tru className="mx-auto size-20 lg:absolute lg:left-14 lg:top-5" bob />
          <p className="mt-4 font-mono text-micro uppercase tracking-[0.16em] text-ink-subtle lg:mt-0">
            Your quote agent for South Africa
          </p>
          <h1 className="mt-3 text-balance text-large-title font-semibold text-ink">
            Quotes that come with{" "}
            <span className="font-serif font-normal tracking-[-0.03em] text-accent">receipts</span>.
          </h1>
          <p className="mx-auto mt-5 max-w-[58ch] text-pretty text-body leading-relaxed text-ink-muted">
            Tell True Quote what you need in one sentence. It compares medical aid, car cover and
            personal loans, then shows the rate-table line behind every rand.
          </p>
        </div>

        <form
          action="/quote"
          method="get"
          className="mx-auto mt-8 w-full max-w-[680px] overflow-hidden rounded-card border border-line-strong bg-surface-raised shadow-lift transition-[border-color,box-shadow] duration-short focus-within:border-accent focus-within:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-accent)_10%,transparent),var(--shadow-lift)]"
        >
          <div className="flex items-center gap-2 p-2">
            <label htmlFor="landing-q" className="sr-only">
              What do you need to compare?
            </label>
            <input
              id="landing-q"
              name="q"
              type="text"
              required
              autoComplete="off"
              placeholder="Medical aid, car or loan"
              className="min-h-12 min-w-0 flex-1 bg-transparent px-3 text-field text-ink outline-none placeholder:text-ink-subtle"
            />
            <button
              type="submit"
              aria-label="Compare this"
              className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-accent-fill text-on-accent shadow-rest transition-[filter,transform] duration-short hover:brightness-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <ArrowUp aria-hidden className="size-5" weight="bold" />
            </button>
          </div>

          <div className="flex flex-col gap-2 border-t border-line px-3 py-2 sm:flex-row sm:items-center">
            <span className="shrink-0 text-micro font-medium uppercase tracking-[0.12em] text-ink-subtle">Try</span>
            <div className="flex flex-wrap items-center gap-2">
              {CHIPS.map((chip) => (
                <Link
                  key={chip.label}
                  href={"/quote?q=" + encodeURIComponent(chip.prompt)}
                  className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border border-line px-4 text-footnote text-ink-muted transition-colors duration-short hover:border-accent/40 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {chip.label}
                </Link>
              ))}
            </div>
          </div>
        </form>

        <p className="mt-4 text-center text-caption leading-relaxed text-ink-subtle">
          <span className="sm:hidden">Free · 2025 rates · Callback optional</span>
          <span className="hidden sm:inline">Free to compare</span>
          <span aria-hidden className="hidden sm:inline"> · </span>
          <span className="hidden sm:inline">2025 indicative rates</span>
          <span aria-hidden className="hidden sm:inline"> · </span>
          <span className="hidden sm:inline">One callback, only if you ask</span>
        </p>

        <div className="mx-auto mt-8 w-full max-w-[820px] border-t border-line pt-5">
          <div className="mx-auto flex w-fit flex-col items-start gap-3 text-footnote text-ink-muted sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-6">
            <span className="inline-flex items-center gap-1.5">
              <Receipt aria-hidden className="size-4 text-ink-subtle" />
              A source line on every figure
            </span>
            <span className="inline-flex items-center gap-1.5">
              <SealCheck aria-hidden className="size-4 text-verify" weight="fill" />
              Checked twice before a lock
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle aria-hidden className="size-4 text-verify" weight="fill" />
              No account, no phone number to compare
            </span>
          </div>
        </div>

      </div>
    </section>
  );
}
