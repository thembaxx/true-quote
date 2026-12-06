import { ArrowRight } from "@phosphor-icons/react/dist/ssr";

/**
 * The last ask. It repeats the native GET so a visitor can begin without
 * scrolling back to the hero, and it never asks for contact details.
 */
export function ClosingCta() {
  return (
    <section className="bg-[#123e2a] text-[#f5f2e9]">
      <div className="mx-auto grid w-full max-w-[77rem] grid-cols-1 gap-x-16 gap-y-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-12 lg:items-end lg:py-28">
        <div className="lg:col-span-7">
          <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.14em] text-[#f5f2e9]/65">
            <span aria-hidden className="h-px w-6 bg-[#f5f2e9]/40" />
            04 / Sentence in, receipt out
          </p>
          <h2 className="mt-6 max-w-[15ch] font-serif text-[clamp(2.25rem,4.7vw,4rem)] font-medium leading-[1.02] tracking-[-0.035em]">
            What is the next thing you have to decide?
          </h2>
        </div>

        <div className="lg:col-span-5">
          <p className="max-w-[38ch] text-pretty text-[1.0625rem] leading-relaxed text-[#f5f2e9]/70">
            One sentence is enough. No account, no phone number, no queue. The catch is on the
            first card.
          </p>

          <form
            action="/quote"
            method="get"
            className="mt-6 flex flex-col gap-1.5 rounded-control bg-[#f5f2e9] p-1.5 text-[#16150f] sm:flex-row sm:items-stretch"
          >
            <label htmlFor="cta-q" className="sr-only">
              What do you need to compare?
            </label>
            <input
              id="cta-q"
              name="q"
              required
              autoComplete="off"
              placeholder="Hospital plan for a family…"
              className="min-h-12 min-w-0 flex-1 rounded-[3px] bg-transparent px-3 text-field text-[#16150f] outline-none placeholder:text-[#6b6656]"
            />
            <button
              type="submit"
              className="group inline-flex min-h-12 w-full shrink-0 items-center justify-center gap-2 rounded-[3px] bg-[#123e2a] px-5 text-footnote font-semibold text-[#f5f2e9] transition-[background-color,transform] duration-short hover:bg-[#1b5b3c] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f5f2e9] sm:w-auto"
            >
              <span className="max-[359px]:hidden">Open the desk</span>
              <ArrowRight
                aria-hidden
                className="size-4 transition-transform duration-short group-hover:translate-x-0.5"
                weight="bold"
              />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
