import { Fragment, type CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowUp,
  Car,
  CheckCircle,
  HandCoins,
  Heartbeat,
  Receipt,
  ShieldCheck,
} from "@phosphor-icons/react/dist/ssr";
import { CATEGORY_PROMPTS } from "@/lib/landing";

const WORDS = ["Quotes", "that", "come", "with"];

const CHIPS = [
  { label: "Medical aid", prompt: CATEGORY_PROMPTS.medical, Icon: Heartbeat },
  { label: "Car cover", prompt: CATEGORY_PROMPTS.car, Icon: Car },
  { label: "A loan", prompt: CATEGORY_PROMPTS.credit, Icon: HandCoins },
];

const TRUST = [
  { label: "Checked twice", Icon: CheckCircle },
  { label: "A source line on every figure", Icon: Receipt },
  { label: "No account or phone number", Icon: ShieldCheck },
];

/**
 * The first sentence is the product. The form is a native GET to the quote
 * desk, so it works before hydration and the question survives a reload.
 */
export function Hero() {
  return (
    <section className="relative isolate overflow-hidden pb-14 pt-12 sm:pb-24 sm:pt-20 lg:pt-24">
      <div className="hero-orb" aria-hidden />

      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="mx-auto max-w-[820px] text-center">
          <p className="font-mono text-micro uppercase tracking-[0.16em] text-ink-subtle">
            The comparison desk
            <span className="hidden min-[360px]:inline"> · South Africa</span>
          </p>
          <h1
            aria-label="Quotes that come with receipts."
            className="mx-auto mt-5 text-large-title font-semibold text-ink sm:mt-6"
          >
            {WORDS.map((word, index) => (
              <Fragment key={word}>
                <span className="hero-word" aria-hidden>
                  <span style={{ "--word": index } as CSSProperties}>{word}</span>
                </span>{" "}
              </Fragment>
            ))}
            <span className="hero-word" aria-hidden>
              <span
                style={{ "--word": WORDS.length } as CSSProperties}
                className="italic text-accent"
              >
                receipts.
              </span>
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-[54ch] text-pretty text-body leading-relaxed text-ink-muted sm:text-[1.1875rem]">
            Medical aid, car cover and personal loans, compared in one sentence.
            Every rand carries the rate-table line and the catch behind it.
          </p>
        </div>

        <div className="mx-auto mt-8 max-w-[640px] sm:mt-10">
          <form
            action="/quote"
            method="get"
            className="group flex items-center gap-2 rounded-[1.35rem] border-[1.5px] border-line bg-surface p-2 shadow-lift transition-[border-color,box-shadow,transform] duration-medium ease-ui focus-within:-translate-y-0.5 focus-within:border-accent focus-within:shadow-[0_0_0_5px_color-mix(in_srgb,var(--color-accent)_12%,transparent),var(--shadow-lift)]"
          >
            <label htmlFor="landing-q" className="sr-only">
              What do you need to compare?
            </label>
            <input
              id="landing-q"
              name="q"
              type="text"
              required
              autoComplete="off"
              placeholder="Medical aid for two kids…"
              className="min-h-12 min-w-0 flex-1 bg-transparent px-3 text-field text-ink outline-none placeholder:text-ink-subtle"
            />
            <button
              type="submit"
              aria-label="Compare this"
              className="inline-flex h-12 w-12 shrink-0 items-center justify-center gap-2 rounded-full bg-accent-fill text-on-accent shadow-rest transition-[filter,transform,box-shadow] duration-short hover:-translate-y-0.5 hover:brightness-110 hover:shadow-[0_10px_22px_-10px_var(--color-accent-fill)] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:w-auto sm:px-5"
            >
              <span className="hidden sm:inline">Compare</span>
              <ArrowUp aria-hidden className="size-[18px] sm:size-4" weight="bold" />
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-2 sm:gap-x-3">
            <span className="hidden font-mono text-micro uppercase tracking-[0.12em] text-ink-subtle sm:inline">
              Or start with
            </span>
            {CHIPS.map(({ label, prompt, Icon }) => (
              <Link
                key={label}
                href={"/quote?q=" + encodeURIComponent(prompt)}
                className="group inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-footnote font-medium text-ink transition-[border-color,background-color,transform] duration-short hover:-translate-y-0.5 hover:border-accent/50 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:px-3.5"
              >
                <Icon aria-hidden className="size-4 text-accent" />
                {label}
              </Link>
            ))}
          </div>

          <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2.5 text-caption text-ink-muted sm:mt-8">
            {TRUST.map(({ label, Icon }) => (
              <li key={label} className="flex items-center gap-1.5">
                <Icon aria-hidden className="size-4 shrink-0 text-accent" weight="fill" />
                {label}
              </li>
            ))}
          </ul>

          <p className="mx-auto mt-5 max-w-[52ch] text-center text-caption leading-relaxed text-ink-subtle">
            Indicative 2025 rate tables. Final terms need underwriting; credit needs an NCA
            affordability assessment.
          </p>
        </div>
      </div>
    </section>
  );
}
