import { Plus } from "@phosphor-icons/react/dist/ssr";

const QUESTIONS = [
  {
    q: "Is this a quote or an estimate?",
    a: "An indicative comparison from 2025 rate tables. A locked quote is a dated record of what you saw, not a bound policy. The provider still underwrites it, and credit still needs an affordability assessment.",
  },
  {
    q: "Where do the figures come from?",
    a: "Typed engines price every option from the app's own rate tables. The model arranges the cards but never does the arithmetic. A finished turn is re-derived before a lock is offered, and the server repeats the check before it issues a reference.",
  },
  {
    q: "Do I have to give a phone number?",
    a: "No. Comparison never asks for a phone number or an account. A callback is a separate, off-by-default choice inside the lock sheet, and you can turn it off before saving.",
  },
  {
    q: "What is the catch on a card?",
    a: "The clause that changes the decision: a day-to-day gap, an excess, a waiting period or the real cost of credit. It sits under the price in full, not behind a PDF link. The verifier compares it to the rate row character for character.",
  },
  {
    q: "Can I change one number without starting over?",
    a: "Yes. A finished comparison has a what-if panel on desktop and a sheet on a phone. Move the age, the children, the budget or the term; the premium and the catch recompute on your device from the same tables.",
  },
];

/** Five questions, answered plainly. Native disclosure, so it works without JavaScript. */
export function Faq() {
  return (
    <section id="questions" className="scroll-mt-24 border-t border-line py-16 sm:py-24">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid gap-8 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16">
          <div>
            <p className="font-mono text-micro uppercase tracking-[0.14em] text-accent">
              Questions
            </p>
            <h2 className="mt-3 max-w-[12ch] text-title-1 font-semibold text-ink">
              The things worth <em className="italic text-accent">asking.</em>
            </h2>
            <p className="mt-4 max-w-[38ch] text-body leading-relaxed text-ink-muted">
              No sales script. If a question is not here, ask it at the desk in one sentence.
            </p>
          </div>

          <div className="border-t border-line">
            {QUESTIONS.map((item) => (
              <details key={item.q} className="group border-b border-line">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-5 py-5 text-left text-[1.0625rem] font-semibold leading-snug text-ink transition-colors duration-short hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line text-ink-muted transition-[transform,background-color,border-color,color] duration-medium ease-ui group-open:rotate-45 group-open:border-accent/40 group-open:bg-accent-soft group-open:text-accent">
                    <Plus aria-hidden className="size-4" />
                  </span>
                </summary>
                <p className="max-w-[66ch] pb-6 pr-10 text-body leading-relaxed text-ink-muted">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
