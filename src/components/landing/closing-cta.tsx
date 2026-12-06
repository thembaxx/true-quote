import { ArrowUpRight, SealCheck } from "@phosphor-icons/react/dist/ssr";

/**
 * The last ask. It repeats the native GET so a visitor can begin without
 * scrolling back to the hero, and it never asks for contact details.
 */
export function ClosingCta() {
  return (
    <section className="pb-16 sm:pb-24">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="relative isolate overflow-hidden rounded-[1.75rem] bg-accent-fill px-6 py-12 text-on-accent sm:rounded-[2rem] sm:px-12 sm:py-16">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-20 -top-28 size-[26rem] rounded-full border border-on-accent/10"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-8 -top-16 size-[19rem] rounded-full border border-on-accent/10"
          />
          <div className="relative max-w-[640px]">
            <p className="flex items-center gap-2 font-mono text-[0.6875rem] uppercase tracking-[0.16em] text-on-accent/85">
              <SealCheck aria-hidden className="size-4" weight="fill" />
              Sentence in Â· receipt out
            </p>
            <h2 className="mt-4 text-balance font-serif text-[clamp(2rem,4.4vw,3.4rem)] font-semibold leading-[1.05] tracking-[-0.02em]">
              What is the next thing you have to decide?
            </h2>
            <p className="mt-4 max-w-[48ch] text-pretty text-[1.0625rem] leading-relaxed text-on-accent/80">
              One sentence is enough. No account, no phone number, no queue. The catch is on the
              first card.
            </p>

            <form
              action="/quote"
              method="get"
              className="mt-7 flex flex-col gap-2 rounded-[1.2rem] bg-surface p-2 shadow-[0_16px_40px_-20px_rgb(0_0_0_/_0.45)] sm:flex-row sm:items-center"
            >
              <label htmlFor="cta-q" className="sr-only">
                What do you need to compare?
              </label>
              <input
                id="cta-q"
                name="q"
                required
                autoComplete="off"
                placeholder="Hospital plan for a family of fourâ€¦"
                className="min-h-12 min-w-0 flex-1 bg-transparent px-3 text-field text-ink outline-none placeholder:text-ink-subtle"
              />
              <button
                type="submit"
                className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-ink px-6 text-footnote font-semibold text-canvas transition-[filter,transform] duration-short hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Open the desk
                <ArrowUpRight
                  aria-hidden
                  className="size-4 transition-transform duration-short group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  weight="bold"
                />
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
