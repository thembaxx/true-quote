import { SealCheck } from "@phosphor-icons/react/dist/ssr";
import { Receipt } from "@/components/receipt/Receipt";
import { PROOF } from "@/lib/landing";

const CHECKS = [
  {
    title: "The engine returns the row",
    body: "A typed tool prices the option from the 2025 rate table and returns the clause that changes the decision.",
  },
  {
    title: "The model arranges, never calculates",
    body: "It chooses the cards and copies figures from the tool result. Every rand on screen has a source in that result.",
  },
  {
    title: "The verifier re-derives it",
    body: "The finished turn is checked before a lock is offered, and the server checks it again before it issues a reference.",
  },
];

/** The receipt is the same object at the desk and on the landing page. */
export function ReceiptProof() {
  return (
    <section id="receipt" className="scroll-mt-24 border-t border-line bg-canvas-deep/35 py-14 sm:py-20">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.92fr_1.08fr] lg:items-start lg:gap-14">
        <div className="max-w-[520px]">
          <p className="font-mono text-micro uppercase text-accent">The receipt</p>
          <h2 className="mt-2 text-balance text-title-1 font-semibold text-ink">
            Nothing leaves the desk without its working.
          </h2>
          <p className="mt-3 text-pretty text-body leading-relaxed text-ink-muted">
            A comparison is only useful if you can check it. True Quote keeps the rate-table line,
            the catch and the date together, so a quote can be read a week later.
          </p>

          <ol className="mt-7 flex flex-col">
            {CHECKS.map((check, index) => (
              <li key={check.title} className="grid grid-cols-[2rem_1fr] gap-3 border-t border-line py-4 last:border-b">
                <span className="figure text-caption text-accent">0{index + 1}</span>
                <div>
                  <h3 className="text-callout font-semibold text-ink">{check.title}</h3>
                  <p className="mt-1 text-footnote leading-relaxed text-ink-muted">{check.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="paper relative overflow-hidden rounded-card border border-line p-5 shadow-lift sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-micro uppercase text-ink-subtle">Dated summary · sample</p>
              <p className="mt-2 text-title-3 font-semibold text-ink">
                {PROOF.provider} · {PROOF.plan}
              </p>
              <p className="mt-0.5 text-footnote text-ink-muted">{PROOF.detail}</p>
            </div>
            <SealCheck aria-hidden className="size-8 shrink-0 text-verify" weight="fill" />
          </div>

          <div className="mt-5 flex items-end justify-between gap-4 border-y border-line py-4">
            <div>
              <p className="text-caption text-ink-muted">Monthly premium</p>
              <p className="figure mt-1 text-figure text-ink">{PROOF.price}</p>
            </div>
            <p className="text-right font-mono text-micro uppercase text-ink-subtle">
              Indicative
              <br />
              2025 table
            </p>
          </div>

          <dl className="mt-4 flex flex-col gap-2.5">
            {PROOF.rows.map((row) => (
              <div key={row.label} className="flex items-baseline gap-2 text-footnote">
                <dt className="text-ink-muted">{row.label}</dt>
                <span aria-hidden className="leader" />
                <dd className="figure text-ink">{row.value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-5 border-t border-line pt-4">
            <Receipt
              reference="TQ-2025-SAMPLE-014"
              issuedAt="2025-03-04T09:00:00+02:00"
              stamped={false}
              sample
              note="Sample record. A real reference is issued only when you save a dated summary at the desk."
            />
          </div>

          <p className="mt-4 font-mono text-caption leading-relaxed text-ink-subtle">
            <span className="block break-words">Source: {PROOF.source}</span>
            <span className="block break-words">{PROOF.checked}</span>
          </p>
        </div>
      </div>
    </section>
  );
}
