import { Skeleton } from "@/components/ui/Skeleton";

export function DeckCardSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`grid ${className}`}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 pb-3">
        <Skeleton className="size-12 rounded-tile" />
        <Skeleton className="h-11 w-3/5" />
      </div>
      <Skeleton className="mt-3 h-20 w-full bg-inset" />
      <div className="flex flex-col gap-2 pt-3">
        <Skeleton className="h-10 w-44" />
        <Skeleton className="h-4 w-3/4" />
      </div>
      <div className="flex flex-col gap-3 pt-3">
        <Skeleton className="h-10 w-44" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-5/6" />
        <Skeleton className="h-3 w-2/3" />
      </div>
      <Skeleton className="mt-3 h-11 w-full rounded-full" />
    </div>
  );
}

export function ResultSkeleton() {
  return (
    <div role="status" aria-label="Loading comparison" className="grid w-full max-w-[34rem] gap-3">
      <div aria-hidden="true" className="reply-preview grid gap-5 py-2">
        <div className="flex items-center gap-3">
          <Skeleton className="size-12 rounded-full" />
          <div className="grid flex-1 gap-2">
            <Skeleton className="w-2/5" />
            <Skeleton className="w-3/5" />
          </div>
        </div>
        <div className="grid gap-2 rounded-card bg-inset p-4">
          <Skeleton className="mb-2 w-1/3" />
          <Skeleton />
          <Skeleton className="w-5/6" />
          <Skeleton className="w-2/3" />
        </div>
        <Skeleton className="h-8 w-2/5" />
      </div>
      <span className="sr-only">Loading comparison</span>
    </div>
  );
}
