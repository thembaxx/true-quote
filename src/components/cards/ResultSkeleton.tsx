import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Placeholder for one offer card, sized to the loaded shell-card anatomy
 * measured at every breakpoint (15 Dec 2026 audit): provider row 62px
 * (48px tile, 22+24px name lines, 35×26 rank badge), catch box
 * 168px clamped on mobile / 286px full-text at md / 262px at lg,
 * figure + details block, and the 59px details-CTA row. The middle
 * row is the card's 1fr track, so it absorbs whatever height the
 * breakpoint target (below) demands instead of the card jumping when
 * the real one lands. Shared by ResultSkeleton and the SectionGrid
 * streaming skeleton so the two cannot drift apart again.
 */
export function DeckCardSkeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`grid grid-rows-[auto_auto_1fr_auto] rounded-card bg-shell px-5 py-4 shadow-rest ${className}`}
    >
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 pb-4">
        <Skeleton className="size-12 shrink-0 rounded-tile" />
        <div className="flex min-w-0 flex-col">
          <Skeleton className="h-[22px] w-3/5" />
          <Skeleton className="h-6 w-2/5" />
        </div>
        <Skeleton className="h-[26px] w-[35px] self-start rounded-md" />
      </div>
      <div className="mb-3.5 flex min-h-[168px] flex-col rounded-row border border-catch/30 bg-catch-soft px-3.5 py-3 md:min-h-[286px] lg:min-h-[262px]">
        <Skeleton className="mb-1.5 h-4 w-16" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-11/12" />
        <Skeleton className="h-6 w-4/5" />
        <Skeleton className="mt-1.5 h-11 w-[124px] md:hidden" />
      </div>
      <div className="flex flex-col gap-3 border-t border-line/80 pt-3.5">
        <div className="flex items-baseline gap-2.5">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-2.5 w-12" />
        </div>
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
        <Skeleton className="h-3 w-2/3" />
      </div>
      <div className="mt-4 border-t border-line/80 pt-3.5">
        <Skeleton className="h-11 w-full rounded-control" />
      </div>
    </div>
  );
}

/**
 * Placeholder deck shown until the first comparison result streams in.
 * Box heights are the measured first-paint deck heights (section header
 * + filters + pager + first card) per breakpoint, so content below the
 * deck does not jump when the real cards replace the skeleton; streamed
 * cards after the first still grow the slot 1:1 (see DeckSlot).
 */
export function ResultSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading comparison"
      className="grid min-h-[982px] gap-4 md:min-h-[910px] md:grid-cols-2 lg:min-h-[885px] xl:min-h-[773px]"
    >
      <span className="sr-only">Loading comparison</span>
      {[0, 1].map((i) => (
        <DeckCardSkeleton key={i} className="max-md:[&:nth-of-type(2)]:hidden" />
      ))}
    </div>
  );
}
