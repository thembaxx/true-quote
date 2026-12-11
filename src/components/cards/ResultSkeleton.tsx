import { Skeleton } from "@/components/ui/Skeleton";

/**
 * Placeholder card grid shown until the first comparison result streams in.
 * The blocks mirror the shell-card anatomy (provider row, catch row, figure
 * row, details row) so the real cards land in the layout the skeleton
 * promised, instead of a shift.
 */
export function ResultSkeleton() {
  return (
    <div role="status" aria-label="Loading comparison" className="grid gap-4 md:grid-cols-2">
      <span className="sr-only">Loading comparison</span>
      {[0, 1].map((i) => (
        <div
          key={i}
          className="squircle flex flex-col gap-3 rounded-card border border-line bg-shell px-4 py-4 shadow-rest"
        >
          <div className="flex items-start justify-between gap-3.5">
            <Skeleton className="size-14 shrink-0 rounded-tile" />
            <Skeleton className="h-5 w-8 rounded-md" />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <div className="flex flex-col gap-2 rounded-row border border-warn/15 bg-warn-soft/35 px-3.5 py-3">
            <Skeleton className="h-2.5 w-16" />
            <Skeleton className="h-2.5 w-full" />
            <Skeleton className="h-2.5 w-4/5" />
          </div>
          <div className="flex items-baseline gap-2.5 border-t border-line pt-3">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-2.5 w-12" />
          </div>
          <div className="mt-auto border-t border-line pt-3">
            <Skeleton className="h-11 w-full rounded-control" />
          </div>
        </div>
      ))}
    </div>
  );
}
