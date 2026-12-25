/** Provider and plan name stay distinct without decorative separator text. */
export function OfferName({ provider, name }: { provider: string; name: string }) {
  return (
    <span className="inline-flex min-w-0 flex-wrap items-baseline gap-x-2">
      <strong>{provider}</strong> <span className="font-normal text-ink-muted">{name}</span>
    </span>
  );
}
