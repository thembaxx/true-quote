import { ArrowDown, CheckCircle, Receipt } from "@phosphor-icons/react/dist/ssr";
import { Tru } from "@/components/brand";
import { PromptLauncher } from "./prompt-launcher";

export function Hero() {
  return (
    <section className="relative overflow-hidden pb-14 pt-10 sm:pb-20 sm:pt-14 lg:pb-24 lg:pt-16">
      <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
        <div className="relative mx-auto flex max-w-[860px] flex-col items-center text-center">
          <div className="stage-in relative mb-6">
            <Tru className="size-20 sm:size-24" bob />
          </div>

          <p className="stage-in stage-delay-1 eyebrow text-ink-muted">
            Your quote agent for South Africa
          </p>

          <h1 className="stage-in stage-delay-2 mt-5 display-hero text-balance text-ink">
            Quotes that come{" "}
            <br className="hidden sm:block" />
            with <span className="text-accent">receipts</span>.
          </h1>

          <p className="stage-in stage-delay-3 lede mt-5 max-w-[590px]">
            Tell True Quote what you need in one sentence. It compares medical aid, car cover and
            personal loans, then shows the rate-table line behind every rand.
          </p>

          <div className="stage-in stage-delay-4 mt-7 w-full max-w-[668px]">
            <PromptLauncher />
          </div>

          <div className="stage-in stage-delay-5 mx-auto mt-7 flex w-fit flex-col items-start gap-2 text-left text-meta text-ink-muted sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-6 sm:text-center">
            <span className="inline-flex items-start gap-2">
              <Receipt aria-hidden className="mt-0.5 size-4 shrink-0" />
              A source line on every figure
            </span>
            <span className="inline-flex items-start gap-2">
              <CheckCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-verify" weight="fill" />
              Checked twice before a quote can be locked
            </span>
          </div>
        </div>

        <div className="stage-in stage-delay-5 mt-16 hidden justify-center sm:flex">
          <a
            href="#how"
            className="group inline-flex flex-col items-center gap-2 text-caption text-ink-muted transition-colors hover:text-ink"
          >
            See how a conversation works
            <span className="grid size-9 place-items-center rounded-full border border-line bg-surface transition-transform duration-300 group-hover:translate-y-1">
              <ArrowDown aria-hidden className="size-4" />
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}