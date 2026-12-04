import { CheckCircle, ShieldCheck } from "@phosphor-icons/react/dist/ssr";

const RULES = [
  {
    title: "No lead auctions",
    body: "We don't sell your number to five call centres. There is one callback, and only if you ask for it.",
  },
  {
    title: "The catch comes first",
    body: "Network limits, excesses and co-payments sit under the price, not in a PDF after the sale.",
  },
  {
    title: "Checked, then checked again",
    body: "The page verifies each figure. The server re-derives it before a quote reference can be issued.",
  },
  {
    title: "2025 rates, labelled",
    body: "A snapshot is not a live rate card. The app says indicative, and shows which table the number came from.",
  },
];

export function Principles() {
  return (
    <section id="why" className="relative overflow-hidden bg-ink py-20 text-[#f7f2e7] sm:py-28">
      <div className="relative mx-auto max-w-[1220px] px-5 sm:px-8">
        <div className="grid gap-14 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <div>
            <p className="eyebrow text-[#8fabff]">The rules</p>
            <h2 className="display-section mt-5 max-w-[480px]">
              Built for the way cover is sold here.
            </h2>
            <p className="mt-6 max-w-[430px] text-body leading-[1.7] text-[#c4bdae]">
              Scheme rates, network hospitals, NCA caps, excesses. The fine print has its own
              vocabulary. True Quote is built around it, not translated from somewhere else.
            </p>

            <div className="mt-10 max-w-[430px] border-t border-white/15 pt-5">
              <p className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-[#8fabff]">
                The test
              </p>
              <p className="mt-2 text-body leading-relaxed text-[#d8d1c2]">
                A cheap premium with a R3 500 excess is not cheap. We show the whole thing.
              </p>
            </div>
          </div>

          <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {RULES.map((rule) => (
              <div key={rule.title} className="border-t border-white/15 pt-5">
                <h3 className="text-[1.2rem] font-semibold leading-snug tracking-[-0.025em] text-[#f7f2e7]">
                  {rule.title}
                </h3>
                <p className="mt-2.5 text-body leading-relaxed text-[#c4bdae]">{rule.body}</p>
              </div>
            ))}

            <div className="sm:col-span-2">
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/15 pt-5 text-[0.8rem] text-[#b0a99b]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="size-4 text-[#8fabff]" weight="fill" aria-hidden />
                  Not the insurer. Not the lender. The check in between.
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle className="size-4 text-[#8fabff]" weight="fill" aria-hidden />
                  Rates labelled. Assumptions visible.
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
