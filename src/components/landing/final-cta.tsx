import { Tru } from "@/components/brand";
import { PromptLauncher } from "./prompt-launcher";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="bg-canvas pb-14 pt-4 sm:pb-20">
      <div className="mx-auto max-w-[1220px] px-4 sm:px-8">
        <div className="relative overflow-hidden rounded-[2rem] bg-accent px-4 py-16 text-center text-white sm:rounded-[2.75rem] sm:px-10 sm:py-24">
          <Tru className="pointer-events-none absolute bottom-3 right-5 hidden w-[150px] rotate-[6deg] lg:block" bob />

          <div className="relative z-10 mx-auto flex max-w-[720px] flex-col items-center">
            <h2 id="cta-title" className="display-section display-cta max-w-[22ch] text-white">
              Ask the question you’ve been putting off.
            </h2>
            <p className="mt-5 max-w-[540px] text-[1.05rem] leading-relaxed text-white/95">
              Medical aid, car cover, a loan, or the whole month. Tru brings the rates, the catches
              and the receipt.
            </p>

            <div className="mt-9 w-full max-w-[620px]">
              <PromptLauncher variant="cta" />
            </div>

            <p className="mt-10 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-mono text-[0.62rem] uppercase tracking-[0.1em] text-white/90">
              <span className="after:mx-2 after:content-['·']">No account</span>
              <span>No call centre</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
