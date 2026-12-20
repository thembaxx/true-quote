"use client";

/**
 * The QuoteDesk mark: an open-ground sculptural Q formed by a soft superellipse
 * intersecting a 45-degree comparator lens via evenodd geometry, rendered pure in
 * ink on the canvas (or canvas-white in dark mode) with no container box.
 * This is the brand logo, not a UI icon: every icon in the interface is
 * Phosphor (@phosphor-icons/react), and this mark stays bespoke.
 */
const MARK_PATH =
  "M78.70 45.70C78.70 65.00 65.00 78.70 45.70 78.70C26.40 78.70 12.70 65.00 12.70 45.70C12.70 26.40 26.40 12.70 45.70 12.70C65.00 12.70 78.70 26.40 78.70 45.70ZM83.10 62.59C88.76 68.25 88.76 77.43 83.10 83.10C77.43 88.76 68.25 88.76 62.59 83.10L34.30 54.81C28.64 49.15 28.64 39.97 34.30 34.30C39.97 28.64 49.15 28.64 54.81 34.30Z";

export function BrandMark({ className = "size-8" }: { className?: string }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden
        className={
          "shrink-0 text-accent motion-safe:transition-transform motion-safe:duration-micro motion-safe:ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.04] " +
          className
        }
      >
        <path d={MARK_PATH} fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
      </svg>
    </span>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return <span className={"font-display font-semibold text-ink " + className}>QuoteDesk</span>;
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
    <span className={"inline-flex items-center gap-1 text-ink " + className}>
      <BrandMark className="size-9" />
      {/* Semibold callout, noticeably stronger than the footnote-medium
          header controls beside it. Crowded headers hide the wordmark
          only below 360px: at 360px the lockup (~128px) still fits
          beside the icon-only New/Compare pills and the menu button,
          and the common 390px phone keeps its wordmark on the results
          desk, where screenshots get shared. */}
      <Wordmark
        className={
          "text-title-3 tracking-tight " + (crowded ? "hidden min-[360px]:inline" : "inline")
        }
      />
    </span>
  );
}
