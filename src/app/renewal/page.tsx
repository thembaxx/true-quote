import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/ssr";
import { CreditLine } from "@/components/CreditLine";
import { RenewalCheck } from "@/components/RenewalCheck";
import { ScrollProgressBar } from "@/components/ui/ScrollProgressBar";
import { MEDICAL_PLANS } from "@/lib/data/medical-schemes";

export const metadata: Metadata = {
  title: "Medical aid renewal check",
  description:
    "What the published 2027 medical scheme tables say your household will pay, set against what you pay now, with the catch first.",
  alternates: { canonical: "/renewal" },
  openGraph: {
    title: "Medical aid renewal check",
    description:
      "What the published 2027 medical scheme tables say your household will pay, set against what you pay now, with the catch first.",
    url: "/renewal",
  },
};

export default function RenewalPage() {
  return (
    <div className="min-h-dvh bg-page text-ink">
      <header className="desk-header-vt sticky top-0 z-40 border-b border-line/60 bg-page/75 pt-[env(safe-area-inset-top)] text-ink backdrop-blur-xl saturate-150">
        <div className="mx-auto flex min-h-14 w-full max-w-[48rem] items-center justify-between gap-3 px-4 sm:px-8">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-control px-1 text-footnote font-medium text-ink-muted underline-offset-4 transition-colors duration-micro ease-ui active:bg-inset active:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <ArrowLeft aria-hidden className="size-4" weight="bold" />
            Back to the quote desk
          </Link>
          <span
            aria-hidden
            className="truncate text-caption font-semibold tracking-tight text-ink-muted"
          >
            Renewal check
          </span>
        </div>
        <ScrollProgressBar />
      </header>
      <main className="mx-auto w-full max-w-[48rem] px-5 pb-20 pt-6 sm:px-8 sm:pt-10">
        <h1 className="text-balance text-title-1 font-semibold text-ink">
          Check your medical aid renewal
        </h1>
        <p className="mt-4 max-w-[38rem] text-pretty text-body text-ink-muted">
          What the published 2027 tables say your household will pay a month, set against the figure
          you pay now. The catch comes first, and every rand names the table it was read from.
        </p>
        <p className="mt-2 max-w-[38rem] text-pretty text-callout text-ink-muted">
          These tables hold {MEDICAL_PLANS.length} published 2027 medical plans. That is not the
          whole market, and the desk says so rather than ranking a short list as if it were.
        </p>
        <div className="mt-8">
          <RenewalCheck />
        </div>
        <p className="mt-10 text-callout text-ink-muted">
          <Link
            href="/limits"
            className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            What these tables cannot answer yet
          </Link>{" "}
          or{" "}
          <Link
            href="/help"
            className="rounded-mini text-ink underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            read how the desk works
          </Link>
          .
        </p>
        <CreditLine className="mt-12" />
      </main>
    </div>
  );
}
