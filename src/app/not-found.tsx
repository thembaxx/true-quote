import Link from "next/link";
import { Coast } from "@/components/Coast";
import { Brand } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="welcome relative isolate flex min-h-dvh flex-col items-center justify-center gap-5 px-6 pb-40 text-center text-ink">
      <Coast />
      <Brand crowded={false} />
      <h1 className="text-title-1 font-semibold">We couldn’t find this page</h1>
      <p className="text-body text-ink-muted">
        The link may have changed. You can return to your desk or look for an answer in Help.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-12 items-center rounded-control bg-accent-fill px-5 text-callout text-on-accent"
        >
          Back to QuoteDesk
        </Link>
        <Link
          href="/help"
          className="inline-flex min-h-12 items-center rounded-control bg-shell px-5 text-callout"
        >
          Search help
        </Link>
      </div>
    </main>
  );
}
