import { CheckCircle, MagicWand, Receipt as ReceiptIcon, SealCheck, Table } from "@phosphor-icons/react/dist/ssr";
import { BrandMark } from "@/components/brand";
import { PROOF } from "@/lib/landing";

const CHECKS = [
  {
    title: "Priced from the rate table",
    body: "A typed engine prices the option and returns the clause that changes the decision.",
    Icon: Table,
  },
  {
    title: "Arranged, never calculated",
    body: "The model chooses the cards and copies the figures. It never invents a rand.",
    Icon: MagicWand,
  },
  {
    title: "Re-derived before you can lock",
    body: "The finished turn is checked again, on the device and on the server, before a reference is issued.",
    Icon: SealCheck,
  },
];

/** The receipt is the same object at the desk and on the landing page. */
export function ReceiptProof() {
  return (
    <section
      id="receipt"
      className="scroll-mt-24 border-t border-line bg-canvas-deep/35 py-16 sm:py-24"
    >
      <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-20">
        <div className="max-w-[520px]">
          <p className="font-mono text-micro uppercase tracking-[0.14em] text-accent">
            The receipt
          </p>
          <h2 className="mt-3 text-balance text-title-1 font-semibold text-ink">
            Every rand has <em className="italic text-accent">a receipt.</em>
          </h2>
          <p className="mt-4 text-pretty text-body leading-relaxed text-ink-muted">
            A comparison is only useful if you can check it. True Quote keeps the rate-table
            line, the catch and the date together, so a quote still reads a week later.
          </p>

          <ol className="mt-8 flex flex-col gap-1">
            {CHECKS.map(({ title, body, Icon }) => (
              <li key={title} className="flex gap-4 border-t border-line py-5 last:border-b">
                <span className="grid size-11 shrink-0 place-items-center rounded-[0.85rem] bg-accent-soft text-accent">
                  <Icon aria-hidden className="size-5" />
                </span>
                <div className="pt-0.5">
                  <h3 className="text-[1.0625rem] font-semibold leading-snug text-ink">{title}</h3>
                  <p className="mt-1 text-footnote leading-relaxed text-ink-muted">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className="relative mx-auto w-full max-w-[520px] lg:justify-self-end">
          <div className="receipt-edge paper relative overflow-hidden rounded-t-[16px] border border-line px-6 pb-12 pt-6 shadow-lift sm:px-8 sm:pt-8">
            <div className="flex items-center justify-between gap-4">
              <span className="inline-flex items-center gap-2 text-ink">
                <BrandMark className="size-7" />
                <span className="font-serif text-[1.05rem] font-semibold tracking-[-0.02em]">
                  True Quote
                </span>
              </span>
              <span className="font-mono text-[0.625rem] uppercase tracking-[0.16em] text-ink-subtle">
                Quote record
              </span>
            </div>

            <div className="mt-6 flex items-start justify-between gap-4 border-b border-dashed border-line-strong pb-5">
              <div className="min-w-0">
                <p className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-accent">
                  Checked · sample
                </p>
                <p className="mt-1.5 font-serif text-[1.4rem] font-semibold leading-tight text-ink">
                  {PROOF.provider}
                </p>
                <p className="text-callout text-ink-muted">{PROOF.plan}</p>
              </div>
              <SealCheck aria-hidden className="size-7 shrink-0 text-accent" weight="fill" />
            </div>

            <div className="flex items-end justify-between gap-4 py-5">
              <div>
                <p className="font-mono text-[0.625rem] uppercase tracking-[0.14em] text-ink-subtle">
                  Monthly premium
                </p>
                <p className="figure mt-1 text-figure text-ink">{PROOF.price}</p>
              </div>
              <p className="pb-1 text-right font-mono text-[0.625rem] uppercase leading-relaxed tracking-[0.1em] text-ink-subtle">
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
                <dt className="flex items-center gap-1.5 text-ink-muted">
                  <ReceiptIcon aria-hidden className="size-3.5" />
                  {PROOF.detail}
                </dt>
                <span aria-hidden className="leader" />
                <dd className="receipt-figure shrink-0 text-ink">{PROOF.price}</dd>
              </div>
            </dl>

            <div className="mt-5 flex items-baseline justify-between gap-3 border-t border-line pt-4">
              <span className="text-callout font-semibold text-ink">Total</span>
              <span className="figure text-[1.65rem] text-ink">{PROOF.price}</span>
            </div>

            <div className="mt-5 rounded-r-[10px] rounded-l-[3px] border-l-[3px] border-warn bg-warn-soft px-3.5 py-3">
              <p className="text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-warn">
                The catch
              </p>
              <p className="mt-1 text-footnote leading-relaxed text-ink">{PROOF.catchLine}</p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-line-strong pt-4">
              <div>
                <p className="font-mono text-[0.625rem] uppercase tracking-[0.1em] text-ink-subtle">
                  Sample reference
                </p>
                <p className="receipt-figure mt-0.5 text-caption text-ink">TQ-2025-SAMPLE-014</p>
              </div>
              <p className="flex items-center gap-1.5 text-caption text-ink-muted">
                <CheckCircle aria-hidden className="size-4 text-accent" weight="fill" />
                {PROOF.checked}
              </p>
            </div>

            <div className="mt-5 flex items-end justify-between gap-6 border-t border-line pt-4">
              <p className="max-w-[32ch] text-[0.6875rem] leading-relaxed text-ink-subtle">
                Sample date 4 Mar 2025. A real reference is issued only when you save a dated
                summary at the desk.
              </p>
              <div aria-hidden className="barcode h-8 w-24 shrink-0 opacity-70" />
            </div>
          </div>

          <p className="mx-auto mt-3 max-w-[48ch] text-center font-mono text-[0.6875rem] leading-relaxed text-ink-subtle lg:text-left">
            Source: {PROOF.source} · {PROOF.checked}
          </p>
        </div>
      </div>
    </section>
  );
}
