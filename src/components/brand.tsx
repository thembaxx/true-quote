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
        <rect width="32" height="32" rx="8" className="fill-mark-bg" />
        <path
          d="M9.5 8h13v15.6l-2.17-1.35-2.16 1.35-2.17-1.35-2.17 1.35-2.16-1.35L9.5 23.6V8Z"
          className="fill-brand-mark"
        />
        <path
          d="m12.6 15 2.3 2.2 4.5-4.8"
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
  return <span className={"font-sans font-semibold tracking-[-0.025em] " + className}>QuoteDesk</span>;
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
    <span className={"inline-flex items-center gap-2.5 text-ink " + className}>
      <BrandMark className="size-7" />
      <Wordmark className={"text-body " + (crowded ? "hidden min-[560px]:inline" : "inline")} />
    </span>
  );
}
