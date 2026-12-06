"use client";

import Link from "next/link";
import { ArrowUpRight, CaretDown, DownloadSimple } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";

const STATUS = {
  checked: {
    label: "Checked",
    className: "border-verify/35 bg-verify-soft text-verify",
  },
  working: {
    label: "Working",
    className: "border-accent/30 bg-accent-soft text-accent",
  },
  draft: {
    label: "Draft",
    className: "border-line bg-muted text-ink-muted",
  },
} as const;

/**
 * The page head of the desk: the breadcrumb, the comparison's name, its
 * verification state, and the one export that exists only when a record does.
 */
export function DeskPageHeader({
  title,
  reference,
  status,
  canExport,
  exporting,
  onExport,
}: {
  title: string;
  reference: string;
  status: keyof typeof STATUS;
  canExport: boolean;
  exporting: boolean;
  onExport: () => void;
}) {
  const tone = STATUS[status];

  return (
    <header className="desk-up flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-mono text-micro uppercase tracking-[0.14em] text-ink-subtle">
          Quotes
          <span aria-hidden className="text-line-strong">
            /
          </span>
          <span className="text-ink-muted">{reference}</span>
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-balance text-title-2 font-semibold leading-[1.1] text-ink sm:text-title-1">
            {title}
          </h1>
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] ${tone.className}`}
          >
            <span aria-hidden className="size-1.5 rounded-full bg-current" />
            {tone.label}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={onExport}
          disabled={!canExport}
          loading={exporting}
          title={canExport ? "Download the indicative schedule" : "Lock a quote to export its schedule"}
          icon={<DownloadSimple aria-hidden className="size-4" />}
        >
          <span className="hidden sm:inline">Export schedule</span>
          <span className="sm:hidden">Export</span>
        </Button>
        <Link
          href="/"
          className="hidden min-h-11 items-center gap-1 rounded-full px-2 text-caption font-semibold text-ink-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent min-[420px]:inline-flex"
        >
          How it works
          <ArrowUpRight aria-hidden className="size-3.5" weight="bold" />
        </Link>
      </div>

      <details className="group/workings hidden w-full sm:block">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-caption font-semibold text-ink-muted [&::-webkit-details-marker]:hidden">
          How this figure is built
          <CaretDown
            aria-hidden
            className="size-3.5 transition-transform duration-short group-open/workings:rotate-180"
          />
        </summary>
        <p className="max-w-[80ch] pb-1 text-callout leading-relaxed text-ink-muted">
          Typed engines price every option from the 2025 rate tables. The model arranges the cards
          but never does the arithmetic, and each figure is re-derived from the tool result before a
          quote can be locked.
        </p>
      </details>
    </header>
  );
}
