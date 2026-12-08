import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Placeholder card grid shown until the first comparison result streams in.
 * The blocks mirror the offer-card anatomy (48px tile, catch, figure) so the
 * real cards land in the layout the skeleton promised, instead of a shift.
 */
export function ResultSkeleton() {
  return (
    <div role="status" aria-label="Loading comparison" className="grid gap-4 md:grid-cols-2">
      <span className="sr-only">Loading comparison</span>
      {[0, 1].map((i) => (
        <div
          key={i}
          className="flex flex-col gap-4 rounded-card border border-line bg-surface p-card sm:p-card-md"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <Skeleton className="size-12 shrink-0 rounded-card-sm" />
              <div className="flex min-w-0 flex-1 flex-col gap-2.5 pt-1">
                <Skeleton className="h-2.5 w-24" />
                <Skeleton className="h-5 w-3/5" />
              </div>
            </div>
            <Skeleton className="mt-1 h-4 w-8 shrink-0" />
          </div>
          <div className="flex flex-col gap-2 border-l-2 border-line pl-3">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-2.5 w-full" />
            <Skeleton className="h-2.5 w-4/5" />
          </div>
          <div className="flex items-baseline gap-2.5 border-t border-line pt-4">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-2.5 w-12" />
          </div>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-2.5 w-full" />
            <Skeleton className="h-2.5 w-4/5" />
          </div>
          <div className="mt-auto flex items-center justify-end pt-2">
            <Skeleton className="h-11 w-28 rounded-control" />
          </div>
        </div>
      ))}
    </div>
  );
}
