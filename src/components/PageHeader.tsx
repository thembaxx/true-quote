"use client";

import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/dist/csr/ArrowLeft";
import { BrandMark } from "@/components/brand";
import { ScrollProgressBar } from "@/components/ui/ScrollProgressBar";

/**
 * Shared sticky frosted header for secondary pages so every route shares
 * the desk's view-transition header, 44px back target, safe-area inset,
 * scroll progress hairline, and clean print hiding.
 */
export function PageHeader({
  title,
  maxWidth = "max-w-[48rem]",
}: {
  title?: string;
  maxWidth?: string;
}) {
  return (
    <header
      data-print-hide
      className="desk-header-vt sticky top-0 z-40 border-b border-line/60 bg-page/75 pt-[env(safe-area-inset-top)] text-ink backdrop-blur-xl saturate-150 print:hidden"
    >
      <div
        className={`mx-auto flex min-h-14 w-full ${maxWidth} items-center justify-between gap-3 px-4 sm:px-8`}
      >
        <Link
          href="/app"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-control px-1 text-footnote font-medium text-ink-muted underline-offset-4 transition-colors duration-micro ease-ui active:bg-inset active:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowLeft aria-hidden className="size-4" weight="bold" />
          Back to the quote desk
        </Link>
        {title && (
          <span
            aria-hidden
            className="inline-flex min-w-0 items-center gap-1.5 truncate text-caption font-semibold tracking-normal text-ink-muted"
          >
            <BrandMark className="size-5" />
            <span className="truncate">{title}</span>
          </span>
        )}
      </div>
      <ScrollProgressBar />
    </header>
  );
}
