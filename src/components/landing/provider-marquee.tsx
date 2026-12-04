import { PROVIDERS } from "@/lib/landing";

/** A static ledger of the published rate tables behind the app. */
export function ProviderMarquee() {
  return (
    <section aria-labelledby="provider-ledger" className="border-y border-line bg-[#f1ede4] py-8">
      <div className="mx-auto max-w-[1220px] px-5 sm:px-8">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 id="provider-ledger" className="text-control font-semibold text-ink">
            Rate tables in the room
          </h2>
          <p className="text-meta text-ink-muted">{PROVIDERS.length} providers. No paid placement.</p>
        </div>

        <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-line-strong/40 pt-4 sm:grid-cols-4 lg:grid-cols-7">
          {PROVIDERS.map((provider) => (
            <li key={provider} className="text-control text-ink-muted">
              {provider}
            </li>
          ))}
        </ul>

        <p className="mt-4 max-w-[880px] text-meta leading-relaxed text-ink-muted">
          Provider names identify the published rate tables used in the app. They are not
          endorsements, and availability differs by product and profile.
        </p>
      </div>
    </section>
  );
}
