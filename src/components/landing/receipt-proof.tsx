import { CheckCircle, SealCheck } from "@phosphor-icons/react/dist/ssr";
import { BrandMark } from "@/components/brand";
import { PROOF } from "@/lib/landing";

const CHECKS = [
  {
    title: "Priced from the rate table",
    body: "A typed engine prices the option and returns the clause that changes the decision.",
  },
  {
    title: "Arranged, never calculated",
    body: "The model chooses the cards and copies the figures. It never invents a rand.",
  },
  {
    title: "Re-derived before you can lock",
    body: "The finished turn is checked again, on the device and on the server, before a reference is issued.",
  },
];

/** The receipt is the same object at the desk and on the landing page. */
export function ReceiptProof() {
  return (
    <section id="receipt" className="scroll-mt-20 border-b border-line bg-canvas-deep">
      <div className="mx-auto grid w-full max-w-[77rem] grid-cols-1 gap-14 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-12 lg:items-start lg:gap-16 lg:py-28">
        <div className="lg:col-span-5">
          <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-subtle">
            <span aria-hidden className="h-px w-6 bg-line-strong" />
            02 / The receipt
          </p>
          <h2 className="mt-5 text-title-1 font-medium text-ink">
            Every rand
            <br />
            has <em className="italic">a receipt.</em>
          </h2>
          <p className="mt-5 max-w-[40ch] text-pretty text-body leading-relaxed text-ink-muted">
            A comparison is only useful if you can check it. True Quote keeps the rate-table line,
            the catch and the date together, so a quote still reads a week later.
          </p>

          <ol className="mt-10">
            {CHECKS.map((item, index) => (
              <li
                key={item.title}
                className={`grid grid-cols-[2.25rem_1fr] gap-x-4 border-t border-line py-6 ${
                  index === CHECKS.length - 1 ? "border-b" : ""
                }`}
              >
                <span className="font-mono text-[11px] tracking-[0.08em] text-ink-subtle">
                  0{index + 1}
                </span>
                <div>
                  <h3 className="font-serif text-[1.125rem] font-medium leading-snug tracking-[-0.015em] text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 max-w-[40ch] text-footnote leading-relaxed text-ink-muted">
                    {item.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="lg:col-span-6 lg:col-start-7">
          <div className="relative mx-auto w-full max-w-[460px]">
            <div className="receipt-edge relative border border-line bg-surface px-6 pb-10 pt-6 shadow-overlay sm:px-8 sm:pt-7">
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-2.5 text-ink">
                  <BrandMark className="size-7" />
                  <span className="font-serif text-[1.05rem] font-medium tracking-[-0.03em]">
                    True Quote
                  </span>
                </span>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-subtle">
                  Quote record
                </span>
              </div>

              <div className="mt-7 flex items-start justify-between gap-4 border-b border-dashed border-line-strong pb-5">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent">
                    Checked · sample
                  </p>
                  <p className="mt-2 font-serif text-[1.5rem] font-medium leading-tight tracking-[-0.02em] text-ink">
                    {PROOF.provider}
                  </p>
                  <p className="mt-0.5 text-callout text-ink-muted">{PROOF.plan}</p>
                </div>
                <span
                  aria-hidden
                  className="grid size-12 shrink-0 -rotate-6 place-items-center rounded-full border border-verify/50 text-verify"
                >
                  <SealCheck className="size-6" weight="fill" />
                </span>
              </div>

              <div className="flex items-end justify-between gap-4 py-5">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-subtle">
                    Monthly premium
                  </p>
                  <p className="figure mt-1.5 text-figure text-ink">{PROOF.price}</p>
                </div>
                <p className="pb-1 text-right font-mono text-[10px] uppercase leading-relaxed tracking-[0.1em] text-ink-subtle">
                  Indicative
                  <br />
                  2025 table
                </p>
              </div>

              <dl className="flex flex-col gap-3 border-t border-dashed border-line-strong pt-5">
                {PROOF.rows.slice(0, 2).map((row) => (
                  <div key={row.label} className="flex items-baseline gap-2 text-footnote">
                    <dt className="text-ink-muted">{row.label}</dt>
                    <span aria-hidden className="leader" />
                    <dd className="receipt-figure shrink-0 text-ink">{row.value}</dd>
                  </div>
                ))}
                <div className="flex items-baseline gap-2 text-footnote">
                  <dt className="text-ink-muted">{PROOF.detail}</dt>
                  <span aria-hidden className="leader" />
                  <dd className="receipt-figure shrink-0 text-ink">{PROOF.price}</dd>
                </div>
              </dl>

              <div className="mt-5 flex items-baseline justify-between gap-3 border-t border-line pt-4">
                <span className="text-callout font-semibold text-ink">Total</span>
                <span className="figure text-[1.65rem] text-ink">{PROOF.price}</span>
              </div>

              <div className="mt-6 border-l-2 border-warn pl-4">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-warn">
                  The catch
                </p>
                <p className="mt-1.5 text-footnote leading-relaxed text-ink">{PROOF.catchLine}</p>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-line-strong pt-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink-subtle">
                    Sample reference
                  </p>
                  <p className="receipt-figure mt-1 text-caption text-ink">TQ-2025-SAMPLE-014</p>
                </div>
                <p className="flex items-center gap-1.5 text-caption text-ink-muted">
                  <CheckCircle aria-hidden className="size-4 text-accent" weight="fill" />
                  {PROOF.checked}
                </p>
              </div>

              <div className="mt-5 flex items-end justify-between gap-6 border-t border-line pt-4">
                <p className="max-w-[32ch] text-[11px] leading-relaxed text-ink-subtle">
                  Sample date 4 Mar 2025. A real reference is issued only when you save a dated
                  summary at the desk.
                </p>
                <div aria-hidden className="barcode h-7 w-20 shrink-0 opacity-60" />
              </div>
            </div>

            <p className="mx-auto mt-4 max-w-[48ch] text-center font-mono text-[10px] uppercase leading-relaxed tracking-[0.08em] text-ink-subtle">
              Source: {PROOF.source} · {PROOF.checked}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
