"use client";

/**
 * The brand-mark square: a purple receipt on a white tile, the check
 * (the product promise) cut through it in ink. Constant across themes —
 * the mark sits on the purple nav band in both appearances.
 */
export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <span className="inline-flex shrink-0">
      <svg viewBox="0 0 32 32" aria-hidden className={"shrink-0 " + className}>
        <rect width="32" height="32" rx="10" className="fill-mark-bg" />
        <path
          d="M9 7.5h14v16.4l-2.33-1.5-2.33 1.5-2.34-1.5-2.33 1.5L11.33 22.4 9 23.9V7.5Z"
          className="fill-brand-mark"
        />
        <path
          d="m12.4 14.8 2.5 2.4 4.8-5.2"
          fill="none"
          className="stroke-mark-ink"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={"font-sans font-normal tracking-[-0.03em] " + className}>QuoteDesk</span>;
}

export function Brand({
  className = "",
  crowded = true,
}: {
  className?: string;
  /** True when Compare or New sit beside the lockup in the header. */
  crowded?: boolean;
}) {
  return (
    // The lockup only appears on the purple nav band, so its ink is the
    // constant on-hero white in both appearances. When Compare or New sit
    // beside it, the wordmark yields below 560px: the full lockup does not
    // fit a compact phone and pushed Settings off-screen at 320px. With
    // nothing beside it (the first run) the name always shows, so a new
    // visitor on a phone sees the product, not only the mark.
    <span className={"inline-flex items-center gap-2.5 text-on-hero " + className}>
      <BrandMark className="size-7" />
      <Wordmark className={"text-body " + (crowded ? "hidden min-[560px]:inline" : "inline")} />
    </span>
  );
}
