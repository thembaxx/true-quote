/** Provider and plan name stay distinct without decorative separator text.
 * Touch target minimum is 44px wide; name wraps responsively.
 */
export function OfferName({ provider, name }: { provider: string; name: string }) {
  return (
    <span className="inline-flex min-w-[44px] flex-wrap items-baseline gap-x-2">
      <strong>{provider}</strong> <span className="font-normal text-ink-muted">{name}</span>
    </span>
  );
}
