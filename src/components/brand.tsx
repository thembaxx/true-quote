"use client";

/**
 * The QuoteDesk mark: an open-ground sculptural Q formed by a soft superellipse
 * intersecting a 45-degree comparator lens via evenodd geometry, rendered in the theme accent.
 * This is the brand logo, not a UI icon: every icon in the interface is
 * Phosphor (@phosphor-icons/react), and this mark stays bespoke.
 */
import { BRAND_MARK_PATH } from "@/lib/brand-mark";
import { cn } from "@/lib/utils";

const MARK_PATH = BRAND_MARK_PATH;

export function BrandMark({
  className = "size-8",
  tile = false,
}: {
  className?: string;
  /** Amber squircle tile behind the mark, the dashboard app-icon treatment. */
  tile?: boolean;
}) {
  if (tile) {
    return (
      <span
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-[0.85rem] bg-honey text-on-honey shadow-[0_8px_18px_-10px_rgb(15_23_42/0.55),inset_0_1px_0_rgb(255_255_255/0.35)] motion-safe:transition-transform motion-safe:duration-micro motion-safe:ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.04]",
          className,
        )}
      >
        <svg viewBox="0 0 100 100" fill="none" aria-hidden className="size-[58%] shrink-0">
          <path d={MARK_PATH} fill="currentColor" fillRule="evenodd" clipRule="evenodd" />
        </svg>
      </span>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center justify-center">
      <svg
        viewBox="0 0 100 100"
        fill="none"
        aria-hidden
        className={cn(
          "shrink-0 text-accent motion-safe:transition-transform motion-safe:duration-micro motion-safe:ease-ui [@media(hover:hover)_and_(pointer:fine)]:group-hover:scale-[1.04]",
          className,
        )}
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
  compactTitle = false,
}: {
  className?: string;
  /** True when Compare or New sit beside the lockup in the header. */
  crowded?: boolean;
  compactTitle?: boolean;
}) {
  return (
    <span className={"inline-flex items-center gap-2 text-ink " + className}>
      <BrandMark tile className="size-9" />
      {/* Semibold callout, noticeably stronger than the footnote-medium
          header controls beside it. Crowded headers hide the wordmark
          only below 360px: at 360px the lockup (~128px) still fits
          beside the icon-only New/Compare pills and the menu button,
          and the common 390px phone keeps its wordmark on the results
          desk, where screenshots get shared. */}
      <Wordmark
        className={
          "text-title-3 tracking-tight " +
          (compactTitle ? "hidden sm:inline" : crowded ? "hidden min-[360px]:inline" : "inline")
        }
      />
    </span>
  );
}
