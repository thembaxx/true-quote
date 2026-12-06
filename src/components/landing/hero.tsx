import Link from "next/link";
import { ArrowRight, SealCheck } from "@phosphor-icons/react/dist/ssr";
import { CATEGORY_PROMPTS } from "@/lib/landing";
import { searchMedical } from "@/lib/engine/medical";
import { formatZar } from "@/lib/engine/money";

const specimen = searchMedical({
  mainMemberAge: 40,
  children: 2,
  maxMonthlyBudgetZar: 3_500,
}).options[0];

const CHIPS = [
  { label: "Medical aid", prompt: CATEGORY_PROMPTS.medical },
  { label: "Car cover", prompt: CATEGORY_PROMPTS.car },
  { label: "A loan", prompt: CATEGORY_PROMPTS.credit },
];

const TRUST = [
  { n: "01", label: "Every figure carries a source line." },
  { n: "02", label: "Checked on this device and on the server." },
  { n: "03", label: "No account. No phone number." },
];

/**
 * The first sentence is the product. The form is a native GET to the quote
 * desk, so it works before hydration and the question survives a reload.
 */
export function Hero() {
  return (
    <section className="relative border-b border-line">
      <div className="mx-auto grid w-full max-w-[77rem] grid-cols-1 gap-x-16 gap-y-14 px-5 pb-14 pt-12 sm:px-8 sm:pt-16 lg:grid-cols-12 lg:pb-20 lg:pt-24">
        <div className="lg:col-span-7">
          <p className="stage-in flex flex-wrap items-center gap-x-1.5 gap-y-1 font-mono text-micro uppercase tracking-[0.14em] text-ink-subtle sm:gap-x-3">
            <span aria-hidden className="h-px w-7 bg-ink" />
            <span className="whitespace-nowrap">The comparison desk</span>
            <span aria-hidden className="text-line-strong">/</span>
            <span className="whitespace-nowrap">South Africa</span>
          </p>

          <h1
            className="stage-in mt-7 text-balance text-large-title font-medium text-ink sm:mt-9"
            style={{ animationDelay: "70ms" }}
          >
            Quotes that come <span className="hidden sm:inline"><br /></span>
            with <em className="italic">receipts</em><span className="text-accent">.</span>
          </h1>

          <p
            className="stage-in mt-6 max-w-[52ch] text-pretty text-[1.125rem] leading-[1.6] text-ink-muted sm:text-[1.25rem]"
            style={{ animationDelay: "140ms" }}
          >
            Medical aid, car cover and personal loans, compared in one sentence. Every rand
            carries the rate-table line and the clause behind it.
          </p>

          <div className="stage-in mt-8 max-w-[620px] sm:mt-10" style={{ animationDelay: "210ms" }}>
            <form
              action="/quote"
              method="get"
              className="group flex flex-col items-stretch gap-0 rounded-control border border-edge bg-surface-raised transition-[border-color,box-shadow] duration-short ease-ui focus-within:border-accent focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent)_14%,transparent)] sm:flex-row"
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
                placeholder="Medical aid for a family"
                className="min-h-[60px] min-w-0 flex-1 rounded-control bg-transparent px-4 text-ellipsis text-field text-ink outline-none placeholder:text-ink-subtle"
              />
              <button
                type="submit"
                aria-label="Compare"
                className="group/cta m-1.5 inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-[3px] bg-accent-fill px-5 text-footnote font-semibold text-on-accent transition-[filter,transform] duration-short hover:brightness-110 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span className="max-[359px]:hidden">Compare</span>
                <ArrowRight
                  aria-hidden
                  className="size-4 transition-transform duration-short group-hover/cta:translate-x-0.5"
                  weight="bold"
                />
              </button>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-caption">
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
                Or price
              </span>
              {CHIPS.map((chip) => (
                <Link
                  key={chip.label}
                  href={`/quote?q=${encodeURIComponent(chip.prompt)}`}
                  className="group inline-flex min-h-11 items-center text-ink transition-colors duration-short hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span className="border-b border-line-strong pb-0.5 transition-colors duration-short group-hover:border-accent">
                    {chip.label}
                  </span>
                </Link>
              ))}
              <span aria-hidden className="hidden h-3 w-px bg-line-strong sm:block" />
              <span className="hidden text-ink-subtle sm:inline">one sentence is enough</span>
            </div>
          </div>
        </div>

        <aside
          aria-label="A specimen comparison"
          className="stage-in relative lg:col-span-5 lg:border-l lg:border-line lg:pl-10"
          style={{ animationDelay: "260ms" }}
        >
          <div className="flex items-baseline justify-between gap-4 border-t border-ink/25 pt-3">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink">
              The catch, on the card
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-subtle">
              2025
            </span>
          </div>

          <div className="mt-7 sm:mt-9">
            <p className="text-caption text-ink-muted">Medical aid · 40 + two children</p>
            <p className="mt-1.5 font-serif text-[1.5rem] leading-tight tracking-[-0.02em] text-ink">
              {specimen ? `${specimen.scheme} ${specimen.plan}` : "Bonitas MedMove"}
            </p>

            <p className="mt-6 flex flex-wrap items-baseline gap-x-2.5">
              <span className="figure text-figure-hero text-ink">
                {specimen ? formatZar(specimen.monthlyPremiumZar) : "R2 730"}
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-ink-subtle">
                a month
              </span>
            </p>

            <div className="mt-7 border-l-2 border-warn pl-4">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-warn">
                The catch
              </p>
              <p className="mt-2 text-pretty text-callout leading-[1.55] text-ink">
                {specimen?.finePrintCatch ??
                  "No day-to-day benefit: GP and specialist visits are paid in full by you."}
              </p>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
              <span className="truncate font-mono text-[11px] tracking-[0.02em] text-ink-subtle">
                {specimen?.planId ?? "bonitas-medmove"}-2025
              </span>
              <span className="inline-flex items-center gap-1.5 text-caption font-semibold text-verify">
                <SealCheck aria-hidden className="size-4" weight="fill" />
                Checked
              </span>
            </div>
            <p className="mt-4 max-w-[42ch] text-caption leading-relaxed text-ink-subtle">
              A specimen priced from the app&apos;s own rate table. The desk re-derives every
              figure for your question.
            </p>
          </div>
        </aside>
      </div>

      <div className="border-t border-line">
        <dl className="mx-auto grid w-full max-w-[77rem] grid-cols-1 px-5 sm:grid-cols-3 sm:px-8">
          {TRUST.map((item, index) => (
            <div
              key={item.n}
              className={`flex items-baseline gap-3 py-5 sm:py-6 ${index > 0 ? "border-t border-line sm:border-t-0 sm:border-l sm:pl-6" : ""} ${index === 1 ? "sm:pl-6" : ""}`}
            >
              <dt className="font-mono text-[11px] tracking-[0.1em] text-ink-subtle">{item.n}</dt>
              <dd className="text-caption leading-relaxed text-ink-muted">{item.label}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
