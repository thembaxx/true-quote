import { PROVIDERS } from "@/lib/providers";
import { ProviderMark } from "@/components/ui/ProviderMark";

/**
 * Provider trust strip (Link merchants-band pattern, research doc 01 §5b):
 * the names come from PROVIDERS — the client-safe registry check:intake
 * asserts covers every provider in the rate tables — so the strip can
 * never name a provider the desk cannot price. The moving track is
 * decorative (the full list is the accessible label); it pauses on
 * hover/focus and becomes a static, scrollable row under reduced motion
 * (globals.css).
 */
export function ProviderMarquee() {
  const doubled = [...PROVIDERS, ...PROVIDERS];
  return (
    <div
      role="img"
      aria-label={`Providers we compare: ${PROVIDERS.map((p) => p.name).join(", ")}`}
      className="provider-marquee w-full"
    >
      <div aria-hidden className="provider-marquee-track flex w-max items-center gap-10 pr-10">
        {doubled.map((provider, i) => (
          <span
            key={`${provider.name}-${i}`}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap text-callout text-ink-subtle"
          >
            <ProviderMark name={provider.name} className="size-5" />
            {provider.name}
          </span>
        ))}
      </div>
    </div>
  );
}
