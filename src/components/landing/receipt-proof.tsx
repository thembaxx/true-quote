"use client";

import { useRef } from "react";
import { useInView } from "motion/react";
import { CheckCircle, Info, ShieldCheck } from "@phosphor-icons/react";
import type { Proof } from "@/lib/landing";

const COVER = [
  { label: "Hospital admission", value: "100%" },
  { label: "Chronic medication", value: "100%" },
  { label: "Day clinic", value: "80%" },
  { label: "GP and specialist", value: "R0" },
];

const ASSURANCES = [
  {
    title: "A row, not a vibe",
    body: "Every premium maps back to a plan ID and a labelled 2025 rate row. If the row is missing, the figure is not shown.",
  },
  {
    title: "Checked twice",
    body: "The page checks the answer as it streams. The server recomputes it again before a quote reference can be issued.",
  },
  {
    title: "The catch travels with it",
    body: "Excesses, exclusions and network limits are part of the quote, not a disclosure you find after you commit.",
  },
];

export function ReceiptProof({ proof }: { proof: Proof }) {
  const stampArea = useRef<HTMLDivElement>(null);
  const inView = useInView(stampArea, { once: true, margin: "-18% 0px" });

  return (
    <section id="receipt" className="scroll-mt-20 bg-surface py-20 sm:py-28">
      <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
        <div className="mx-auto max-w-[750px] text-center">
          <h2 className="display-section text-ink">
            A price is only useful if you can see where it came from.
          </h2>
          <p className="lede mx-auto mt-6 max-w-[620px]">
            Most comparison sites show you a number and ask for your phone number. True Quote shows
            you the line in the rate table, the fine print next to it, and what still has to be
            checked by a person.
          </p>
        </div>

        <div className="relative mt-14 overflow-hidden rounded-[2rem] border border-line bg-[#f3efe6] p-4 sm:mt-16 sm:rounded-[2.5rem] sm:p-8 lg:p-12">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-50 [background-image:radial-gradient(rgb(22_21_15/0.14)_0.7px,transparent_0.7px)] [background-size:16px_16px]"
          />
          <div className="relative mb-5 flex flex-wrap items-center justify-between gap-2 sm:mb-7">
            <span className="rounded-full border border-line-strong/60 bg-surface/80 px-3 py-1 font-mono text-[0.6rem] uppercase tracking-[0.1em] text-ink-muted">
              Demo · indicative 2025 rates
            </span>
            <span className="hidden items-center gap-1.5 text-[0.65rem] font-medium text-verify sm:flex">
              <ShieldCheck className="size-4" weight="fill" aria-hidden />
              Source-linked by design
            </span>
          </div>

          <div className="relative grid gap-4 lg:grid-cols-[1fr_0.94fr] lg:items-center lg:gap-10">
            <article className="rounded-[1.5rem] border border-line bg-surface p-4 shadow-[0_24px_60px_-45px_rgb(22_21_15/0.4)] min-[380px]:p-5 sm:p-7">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft font-semibold text-accent">
                    B
                  </span>
                  <div>
                    <p className="font-mono text-[0.62rem] uppercase tracking-[0.1em] text-ink-muted">
                      Medical aid · hospital plan
                    </p>
                    <h3 className="mt-1 text-title font-semibold text-ink">
                      {proof.provider} {proof.plan}
                    </h3>
                  </div>
                </div>
                <span className="hidden whitespace-nowrap rounded-full bg-[#eaf5ef] px-2 py-1 font-mono text-[0.56rem] uppercase tracking-[0.08em] text-verify min-[380px]:inline-block">
                  Best fit
                </span>
              </div>

              <p className="mt-7 flex flex-wrap items-baseline gap-x-2">
                <span className="figure text-[2.7rem] font-medium leading-none text-ink sm:text-[2.9rem]">
                  {proof.price}
                </span>
                <span className="text-meta text-ink-muted">/ month</span>
              </p>
              <p className="mt-2 text-control text-ink-muted">{proof.detail}</p>

              <div className="mt-6 divide-y divide-line border-y border-line">
                {COVER.map((row) => (
                  <div key={row.label} className="flex items-center justify-between py-2.5 text-control">
                    <span className="text-ink-muted">{row.label}</span>
                    <span className="figure text-control font-medium text-ink">{row.value}</span>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-xl border border-warn/15 bg-warn-soft px-4 py-3.5">
                <p className="flex items-center gap-1.5 font-mono text-[0.58rem] uppercase tracking-[0.09em] text-warn">
                  <Info className="size-3.5" weight="fill" aria-hidden />
                  The catch, in full
                </p>
                <p className="mt-1.5 text-body leading-relaxed text-ink-muted">
                  {proof.catchLine}
                </p>
              </div>

              <div className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-meta text-ink-muted">
                <CheckCircle className="size-3.5 shrink-0 text-verify" weight="fill" aria-hidden />
                <span>Locking is enabled only after both checks pass.</span>
              </div>
            </article>

            <div className="relative">
              <div
                aria-hidden
                className="absolute -left-6 top-1/2 z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-canvas text-ink-subtle lg:grid"
              >
                <CheckCircle className="size-5 text-verify" weight="fill" />
              </div>

              <div
                ref={stampArea}
                className="relative overflow-hidden rounded-[1.15rem] border border-[#ded6c7] bg-[#fffdf7] px-4 py-5 shadow-[0_30px_60px_-42px_rgb(22_21_15/0.5)] min-[380px]:px-5 min-[380px]:py-6 sm:px-7 sm:py-7"
              >
                <div className={
                  "receipt-stamp absolute right-3 top-8 hidden rounded-lg border-2 border-verify/60 px-2.5 py-1 font-mono text-[0.65rem] font-bold uppercase tracking-[0.16em] text-verify min-[380px]:block sm:right-5 " +
                  (inView ? "is-stamped" : "opacity-0")
                }>
                  Checked
                </div>

                <div className="border-b border-dashed border-line-strong pb-4 pr-0 min-[380px]:pr-20">
                  <p className="font-mono text-[0.58rem] uppercase tracking-[0.12em] text-ink-muted min-[380px]:text-[0.62rem] min-[380px]:tracking-[0.14em]">
                    True Quote · verification receipt
                  </p>
                  <p className="mt-1 font-mono text-[0.58rem] text-ink-muted min-[380px]:text-[0.62rem]">SAMPLE · not a policy</p>
                </div>

                <div className="space-y-3 border-b border-dashed border-line-strong py-5">
                  {proof.rows.map((row, index) => (
                    <div
                      key={row.label}
                      className={
                        "flex items-baseline gap-3 " +
                        (index === proof.rows.length - 1 ? "pt-1 text-ink" : "text-ink-muted")
                      }
                    >
                      <span className="text-meta sm:text-control">{row.label}</span>
                      <span className="leader" />
                      <span className="figure text-meta font-medium sm:text-control">{row.value}</span>
                    </div>
                  ))}
                </div>

                <dl className="space-y-2.5 py-5 font-mono text-[0.68rem] leading-relaxed min-[380px]:text-[0.72rem]">
                  <div className="flex flex-col gap-0.5 min-[380px]:flex-row min-[380px]:justify-between min-[380px]:gap-6">
                    <dt className="shrink-0 uppercase tracking-[0.08em] text-ink-muted">Source row</dt>
                    <dd className="text-left text-ink-muted min-[380px]:text-right">{proof.source}</dd>
                  </div>
                  <div className="flex flex-col gap-0.5 min-[380px]:flex-row min-[380px]:justify-between min-[380px]:gap-6">
                    <dt className="shrink-0 uppercase tracking-[0.08em] text-ink-muted">Dataset</dt>
                    <dd className="text-left text-ink-muted min-[380px]:text-right">Indicative 2025 medical rates</dd>
                  </div>
                  <div className="flex flex-col gap-0.5 min-[380px]:flex-row min-[380px]:justify-between min-[380px]:gap-6">
                    <dt className="shrink-0 uppercase tracking-[0.08em] text-ink-muted">Check</dt>
                    <dd className="text-left font-medium text-verify min-[380px]:text-right">{proof.checked}</dd>
                  </div>
                </dl>

                <div className="flex items-center gap-3 border-t border-dashed border-line-strong pt-4">
                  <div aria-hidden className="barcode h-8 w-full opacity-80 min-[380px]:w-[58%]" />
                  <span className="hidden shrink-0 font-mono text-[0.6rem] tracking-[0.12em] text-ink-muted min-[380px]:inline">
                    TQ · 2025 · SAMPLE
                  </span>
                </div>

                <p className="mt-4 flex items-start gap-1.5 text-meta leading-relaxed text-verify">
                  <CheckCircle className="mt-0.5 size-3.5 shrink-0" weight="fill" aria-hidden />
                  Every figure above was re-derived from the rate row. A quote with an unverified
                  figure cannot be locked.
                </p>
              </div>
            </div>
          </div>
        </div>

        <ul className="mt-12 divide-y divide-line border-y border-line">
          {ASSURANCES.map((item) => (
            <li
              key={item.title}
              className="grid gap-1 py-5 sm:grid-cols-[12rem_1fr] sm:gap-8"
            >
              <h3 className="text-[1.02rem] font-semibold tracking-[-0.015em] text-ink">
                {item.title}
              </h3>
              <p className="max-w-[620px] text-body leading-relaxed text-ink-muted">{item.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
