"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle } from "@phosphor-icons/react";
import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { Tru } from "@/components/brand";
import type { PreviewThread } from "@/lib/landing";

const FEATURES = [
  {
    title: "One sentence to start",
    body: "Ages, dependants, the car, the amount. Details are asked only when they change the answer.",
  },
  {
    title: "The catch stays visible",
    body: "Excesses, network limits and excluded visits sit under the price, not on page nine of a PDF.",
  },
  {
    title: "Change one number",
    body: "Move the budget or the loan term and the comparison recomputes on your device.",
  },
];

function ThreadPreview({ thread }: { thread: PreviewThread }) {
  return (
    <div className="preview-panel-in flex h-full flex-col bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-full bg-muted">
            <Tru className="size-8" />
          </span>
          <div>
            <p className="text-[0.88rem] font-semibold leading-tight text-ink">Tru</p>
            <p className="mt-0.5 flex items-center gap-1 text-[0.66rem] text-ink-subtle">
              <span className="size-1.5 rounded-full bg-verify" aria-hidden />
              Rate tables ready
            </p>
          </div>
        </div>
        <span className="rounded-full border border-line px-2.5 py-1 font-mono text-[0.56rem] uppercase tracking-[0.08em] text-ink-subtle">
          Example
        </span>
      </div>

      <div className="flex-1 overflow-y-auto bg-[#fbf9f3] px-4 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex justify-end">
          <p className="max-w-[84%] rounded-[1.15rem] rounded-br-md bg-accent px-3.5 py-2.5 text-[0.85rem] leading-[1.5] text-white">
            {thread.user}
          </p>
        </div>

        <div className="mt-3.5 flex items-start gap-2">
          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-muted">
            <Tru className="size-6" />
          </span>
          <p className="max-w-[86%] pt-1 text-[0.82rem] leading-[1.55] text-ink-muted">
            {thread.assistant}
          </p>
        </div>

        <div className="ml-8 mt-3 overflow-hidden rounded-[1.1rem] border border-line bg-surface shadow-[0_10px_30px_-24px_rgb(22_21_15/0.4)]">
          <div className="flex items-center gap-2 border-b border-line/80 px-3 py-2">
            <span className="grid size-7 place-items-center rounded-full bg-accent-soft text-[0.62rem] font-bold text-accent">
              {thread.provider.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[0.8rem] font-semibold leading-tight text-ink">
                {thread.provider}
              </p>
              <p className="truncate text-[0.68rem] text-ink-subtle">{thread.name}</p>
            </div>
            <span className="whitespace-nowrap rounded-full bg-[#e9f4ee] px-2 py-0.5 font-mono text-[0.56rem] uppercase tracking-[0.06em] text-verify">
              Best fit
            </span>
          </div>

          <div className="px-3 py-3">
            <p className="figure text-[1.55rem] font-medium leading-none text-ink">
              {thread.price}
              <span className="ml-1 font-sans text-[0.58rem] font-normal tracking-normal text-ink-subtle">
                {thread.unit}
              </span>
            </p>
            <p className="mt-1 text-[0.72rem] text-ink-muted">{thread.detail}</p>

            <div className="mt-2.5 rounded-lg bg-[#fdf3e9] px-2.5 py-2">
              <p className="font-mono text-[0.56rem] uppercase tracking-[0.08em] text-warn">
                The catch
              </p>
              <p className="mt-1 text-[0.72rem] leading-[1.45] text-ink-muted">
                {thread.catchLine}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 border-t border-[#d9eadf] bg-[#f1f8f3] px-3 py-2">
            <CheckCircle className="size-3 text-verify" weight="fill" aria-hidden />
            <p className="text-[0.64rem] font-medium leading-snug text-verify">{thread.trace}</p>
          </div>
        </div>

      </div>

      <div className="border-t border-line bg-surface p-3">
        <Link
          href={"/quote?q=" + encodeURIComponent(thread.prompt)}
          className="group flex min-h-11 items-center gap-2 rounded-full border border-line bg-canvas/60 py-1 pl-4 pr-1 transition-[border-color,background-color] duration-200 hover:border-accent/35 hover:bg-canvas focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span className="flex-1 text-[0.82rem] text-ink-muted">Run this comparison</span>
          <span className="grid size-9 place-items-center rounded-full bg-accent text-white transition-colors group-hover:bg-accent-deep">
            <ArrowRight className="size-3.5" weight="bold" aria-hidden />
          </span>
        </Link>
        <p className="mt-2 text-center font-mono text-[0.52rem] uppercase tracking-[0.08em] text-ink-subtle">
          Indicative 2025 rates · not a bound quote
        </p>
      </div>
    </div>
  );
}

export function AppPreview({ threads }: { threads: PreviewThread[] }) {
  return (
    <section
      id="how"
      className="relative scroll-mt-20 border-y border-line bg-[#eef3ff] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
        <div className="grid items-center gap-14 lg:grid-cols-[0.86fr_1.14fr] lg:gap-20">
          <div className="max-w-[490px]">
            <p className="eyebrow text-accent">How it works</p>
            <h2 className="display-section mt-5 text-ink">
              It answers like a person. It cites like an auditor.
            </h2>
            <p className="lede mt-6">
              No forty-field form. Say what you need, watch the options arrive, then change one
              number and see the whole comparison move.
            </p>

            <ol className="mt-9 space-y-6">
              {FEATURES.map((feature, index) => (
                <li key={feature.title} className="flex gap-4">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-accent/20 bg-white/70 font-mono text-[0.7rem] font-medium text-accent">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="text-[1.05rem] font-semibold tracking-[-0.015em] text-ink">
                      {feature.title}
                    </h3>
                    <p className="mt-1.5 text-body leading-relaxed text-ink-muted">
                      {feature.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <Link
              href="/quote"
              className="group mt-9 inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-control font-semibold text-white transition-[transform,background-color] duration-200 hover:-translate-y-px hover:bg-black"
            >
              Start a real comparison
              <ArrowRight
                aria-hidden
                className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                weight="bold"
              />
            </Link>
          </div>

          <div className="flex flex-col items-center lg:items-end">
            <Tabs defaultValue="medical" className="w-full max-w-[430px]">
              <TabsList
                aria-label="Example comparison"
                className="relative mx-auto mb-4 grid w-full grid-cols-3 rounded-full border border-white/80 bg-white/80 p-1 shadow-[0_8px_24px_-20px_rgb(22_21_15/0.4)]"
              >
                <TabsIndicator className="preview-tabs-indicator absolute bottom-1 top-1 rounded-full bg-ink shadow-sm" />
                {threads.map((thread) => (
                  <TabsTab
                    key={thread.id}
                    value={thread.id}
                    className="relative z-10 min-h-11 whitespace-nowrap rounded-full px-1 py-2 text-[0.72rem] font-semibold text-ink-muted transition-colors duration-200 data-[selected]:text-white sm:px-2 sm:text-[0.76rem]"
                  >
                    {thread.tab}
                  </TabsTab>
                ))}
              </TabsList>

              <div className="mx-auto w-full max-w-[430px] overflow-hidden rounded-[2rem] border border-line bg-surface shadow-[0_36px_90px_-48px_rgb(22_21_15/0.45)]">
                <div className="relative h-[630px] sm:h-[610px]">
                  {threads.map((thread) => (
                    <TabsPanel
                      key={thread.id}
                      value={thread.id}
                      className="preview-panel absolute inset-0"
                    >
                      <ThreadPreview thread={thread} />
                    </TabsPanel>
                  ))}
                </div>
              </div>
            </Tabs>

            <div className="mt-6 flex max-w-[430px] items-center gap-2 text-[0.8rem] text-ink-muted">
              <CheckCircle className="size-4 shrink-0 text-verify" weight="fill" aria-hidden />
              <span>Interactive preview. Every figure comes from the app’s own rate tables.</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
