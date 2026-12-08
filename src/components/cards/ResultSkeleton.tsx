import { Skeleton } from "@/components/ui/Skeleton";

/** Placeholder card grid shown until the first comparison result streams in. */
export function ResultSkeleton() {
  return (
    <div role="status" aria-label="Loading comparison" className="grid gap-4 md:grid-cols-2">
      <span className="sr-only">Loading comparison</span>
      {[0, 1].map((i) => (
        <div
          key={i}
          className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex w-full flex-col gap-2.5">
              <Skeleton className="h-2.5 w-24" />
              <Skeleton className="h-4 w-3/5" />
            </div>
            <Skeleton className="h-4 w-16 shrink-0" />
          </div>
          <div className="flex items-baseline gap-2.5 border-t border-line pt-4">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-2.5 w-12" />
          </div>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-2.5 w-full" />
            <Skeleton className="h-2.5 w-4/5" />
          </div>
          <div className="flex flex-col gap-2 rounded-control border border-line p-3">
            <Skeleton className="h-2 w-16" />
            <Skeleton className="h-2.5 w-full" />
            <Skeleton className="h-2.5 w-3/4" />
          </div>
          <div className="mt-auto flex items-center justify-between border-t border-line pt-3">
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="h-9 w-28 rounded-control" />
          </div>
        </div>
      ))}
    </div>
  );
}
