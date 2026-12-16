import { Brand } from "@/components/brand";
import { Skeleton } from "@/components/ui/Skeleton";

export default function Loading() {
  return (
    // Not a <main>: the page keeps its own main landmark, and a loading
    // skeleton that streams in beside it would be a second one. role=status
    // is the whole semantics this needs.
    <div
      role="status"
      className="flex min-h-svh flex-col items-center justify-center gap-5 bg-page"
    >
      <Brand crowded={false} />
      <Skeleton className="h-1 w-32" />
      <span className="sr-only">Loading QuoteDesk</span>
    </div>
  );
}
