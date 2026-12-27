import { Brand } from "@/components/brand";
import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    <div
      role="status"
      className="mx-auto flex min-h-svh w-full max-w-[37rem] flex-col items-center justify-center gap-6 bg-page px-4 max-[23rem]:px-3 sm:px-6"
    >
      <Brand crowded={false} />
      <div className="w-full space-y-5" aria-hidden>
        <Skeleton className="mx-auto h-16 w-3/4" />
        <Skeleton className="h-24 w-full" />
        <div className="grid grid-cols-2 gap-2">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
      </div>
      <span className="sr-only">Loading comparisons</span>
    </div>
  );
}
