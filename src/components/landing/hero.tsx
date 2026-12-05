import { ArrowDown, CheckCircle, Receipt } from "@phosphor-icons/react/dist/ssr";
import { Tru } from "@/components/brand";
import { PromptLauncher } from "./prompt-launcher";
import { RateBoard } from "./rate-board";

export function Hero() {
  return (
    <section className="relative overflow-hidden pb-14 pt-10 sm:pb-20 sm:pt-14 lg:pb-24 lg:pt-16">
      <div className="mx-auto grid max-w-[1220px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-[1.04fr_0.96fr] lg:gap-16">
        <div className="mx-auto w-full max-w-[660px] lg:mx-0">
          <div className="stage-in flex items-center gap-3">
            <Tru className="size-12 sm:size-14" bob />
            <span className="max-w-[19ch] text-control font-medium leading-snug text-ink-muted">
              South African quotes, checked against the rate table.
            </span>
          </div>

          <h1 className="stage-in stage-delay-1 display-hero-split mt-6 text-balance text-ink">
            Quotes that come with{" "}
            <span className="font-serif font-normal tracking-[-0.03em] text-accent">receipts</span>.
          </h1>

          <p className="stage-in stage-delay-2 lede mt-5 max-w-[540px]">
            Tell True Quote what you need in one sentence. It compares medical aid, car cover and
            personal loans, then shows the rate-table line behind every rand.
          </p>

          <div className="stage-in stage-delay-3 mt-7 w-full max-w-[620px]">
            <PromptLauncher />
          </div>

          <div className="stage-in stage-delay-4 mt-6 flex flex-col items-start gap-2 text-meta text-ink-muted sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6">
            <span className="inline-flex items-start gap-2">
              <Receipt aria-hidden className="mt-0.5 size-4 shrink-0" />
              A source line on every figure
            </span>
            <span className="inline-flex items-start gap-2">
              <CheckCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-verify" weight="fill" />
              Checked twice before a quote can be locked
            </span>
          </div>

          <a
            href="#how"
            className="stage-in stage-delay-4 mt-8 hidden items-center gap-2 text-caption text-ink-muted transition-colors hover:text-ink sm:inline-flex"
          >
            See how a conversation works
            <span className="grid size-8 place-items-center rounded-full border border-line bg-surface transition-transform duration-300 hover:translate-y-0.5">
              <ArrowDown aria-hidden className="size-3.5" />
            </span>
          </a>
        </div>

        <div className="stage-in stage-delay-2 mx-auto w-full max-w-[660px] lg:mx-0 lg:max-w-none lg:justify-self-end">
          <RateBoard />
        </div>
      </div>
    </section>
  );
}
