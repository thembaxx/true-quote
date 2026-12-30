import Link from "next/link";
import { Brand } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="relative isolate flex min-h-dvh flex-col items-center justify-center gap-5 px-6 pb-[calc(4rem+env(safe-area-inset-bottom))] pt-[calc(4rem+env(safe-area-inset-top))] text-center text-ink">
      <Brand crowded={false} />
      <h1 className="text-title-1 font-semibold">We couldn’t find this page</h1>
      <p className="text-body text-ink-muted">
        The link may have changed. You can return to your desk or look for an answer in Help.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          href="/app"
          className="inline-flex min-h-12 items-center rounded-control bg-accent-fill px-5 text-callout font-medium text-on-accent transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Back to QuoteDesk
        </Link>
        <Link
          href="/help"
          className="inline-flex min-h-12 items-center rounded-control border border-line bg-shell px-5 text-callout font-medium text-ink transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:border-edge focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Search help
        </Link>
      </div>
    </main>
  );
}
