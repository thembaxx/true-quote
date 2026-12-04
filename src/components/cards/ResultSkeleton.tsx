import { Skeleton } from "@/components/ui/Skeleton";

/** Placeholder card grid shown until the first comparison result streams in. */
export function ResultSkeleton() {
  return (
    <div role="status" aria-label="Loading comparison" className="grid gap-4 md:grid-cols-2">
      <span className="sr-only">Loading comparison</span>
      {[0, 1].map((i) => (
        <div
          key={i}
          className="flex flex-col gap-4 rounded-[1.35rem] border border-line bg-surface p-5 shadow-[0_1px_2px_rgb(22_21_15/0.04)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex w-full flex-col gap-2">
              <Skeleton className="h-2.5 w-24" />
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-2.5 w-2/5" />
            </div>
            <Skeleton className="h-5 w-20 shrink-0" />
          </div>
          <Skeleton className="h-7 w-2/5" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-2.5 w-full" />
            <Skeleton className="h-2.5 w-4/5" />
          </div>
          <div className="flex flex-col gap-2 rounded-r-xl border-l-2 border-line bg-muted/45 p-3">
            <Skeleton className="h-2 w-16" />
            <Skeleton className="h-2.5 w-full" />
            <Skeleton className="h-2.5 w-3/4" />
          </div>
          <Skeleton className="mt-auto h-11 w-full rounded-full" />
        </div>
      ))}
    </div>
  );
}
