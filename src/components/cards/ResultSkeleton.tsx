import { Skeleton } from "@/components/ui/Skeleton";

/** Placeholder card grid shown until the first comparison result streams in. */
export function ResultSkeleton() {
  return (
    <div role="status" aria-label="Loading comparison" className="grid gap-4 md:grid-cols-2">
      <span className="sr-only">Loading comparison</span>
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-7 w-2/5" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}
