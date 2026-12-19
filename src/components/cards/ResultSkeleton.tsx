import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Placeholder for one offer card, sized to the loaded shell-card anatomy
 * measured at every breakpoint (15 Dec 2026 audit): provider row 62px
 * (48px tile, 22+24px name lines, 35×26 rank badge), catch box
 * 168px clamped on mobile / 286px full-text at md / 262px at lg,
 * figure + details block, and the 59px details-CTA row. The middle
 * row is the card's 1fr track, so it absorbs whatever height the
 * breakpoint target (below) demands instead of the card jumping when
 * the real one lands. Used inside SectionGrid once the deck is known.
 */
export function DeckCardSkeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`grid grid-rows-[auto_auto_1fr_auto] rounded-card border border-line/85 bg-shell px-5 py-4 dark:border-line ${className}`}
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 pb-3">
        <Skeleton className="size-12 shrink-0 rounded-tile" />
        <div className="flex min-w-0 flex-col">
          <Skeleton className="h-[22px] w-3/5" />
          <Skeleton className="h-6 w-2/5" />
        </div>
        <Skeleton className="h-[26px] w-[35px] self-start rounded-md" />
      </div>
      <div className="mb-3 flex min-h-[168px] flex-col rounded-row border border-catch/30 bg-catch-soft px-3.5 py-3 md:min-h-[286px] lg:min-h-[262px]">
        <Skeleton className="mb-1.5 h-4 w-16" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-11/12" />
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="mt-1.5 h-11 w-[124px] md:hidden" />
      </div>
      <div className="flex flex-col gap-3 border-t border-line/80 pt-3">
        <div className="flex items-baseline gap-2.5">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-2.5 w-12" />
        </div>
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
        <Skeleton className="h-3 w-2/3" />
      </div>
      <div className="mt-3 border-t border-line/80 pt-3">
        <Skeleton className="h-11 w-full rounded-full" />
      </div>
    </div>
  );
}

/**
 * Before verification we don't know the offer count. Mirror the first
 * answer's provider, conditions and amount, with one sweep across the group.
 */
export function ResultSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading comparison"
      className="relative grid w-full max-w-[34rem] gap-3.5 overflow-hidden rounded-card border border-line/85 bg-shell p-4 dark:border-line sm:p-5"
    >
      <span className="sr-only">Loading comparison</span>
      <div aria-hidden className="flex items-center gap-3">
        <Skeleton className="size-12 shrink-0 rounded-tile" />
        <div className="grid flex-1 gap-2">
          <Skeleton className="h-4 w-3/5 rounded-full" />
          <Skeleton className="h-3 w-2/5 rounded-full" />
        </div>
        <Skeleton className="h-4 w-12 rounded-full" />
      </div>
      <div
        aria-hidden
        className="grid gap-2.5 rounded-row border border-catch/25 bg-catch-soft/75 px-3.5 py-3"
      >
        <Skeleton className="h-3 w-1/4 rounded-full" />
        <Skeleton className="h-3.5 w-full rounded-full" />
        <Skeleton className="h-3.5 w-4/5 rounded-full" />
      </div>
      <div
        aria-hidden
        className="flex items-baseline justify-between gap-4 border-t border-line/70 pt-3"
      >
        <Skeleton className="h-8 w-36 rounded-control" />
        <Skeleton className="h-11 w-40 rounded-control" />
      </div>
      <span aria-hidden className="reply-sweep pointer-events-none absolute inset-0" />
    </div>
  );
}
