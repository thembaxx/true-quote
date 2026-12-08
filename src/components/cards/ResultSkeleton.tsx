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
          className="squircle flex flex-col gap-3 rounded-sheet border border-line/60 bg-shell p-3 shadow-link-widget"
        >
          <div className="flex items-center gap-3.5 rounded-row bg-inset px-4 py-3.5">
            <Skeleton className="size-14 shrink-0 rounded-tile" />
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
              <Skeleton className="h-2.5 w-24" />
              <Skeleton className="h-5 w-3/5" />
            </div>
          </div>
          <div className="flex flex-col gap-2 rounded-row bg-inset px-4 py-3.5">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-2.5 w-full" />
            <Skeleton className="h-2.5 w-4/5" />
          </div>
          <div className="flex items-baseline gap-2.5 rounded-row bg-inset px-4 py-3.5">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-2.5 w-12" />
          </div>
          <div className="flex min-h-11 items-center rounded-row bg-inset px-4">
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
      ))}
    </div>
  );
}
