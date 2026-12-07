"use client";

import { DownloadSimple } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";

const STATUS = {
  checked: {
    label: "Checked",
    className: "text-verify",
  },
  working: {
    label: "Working",
    className: "text-accent",
  },
  draft: {
    label: "Draft",
    className: "text-ink-subtle",
  },
} as const;

/**
 * The page head of the desk: one compact 44px row with the comparison's
 * category, its verification state, and the one export that exists only when
 * a record does.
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
    <header className="desk-up flex min-h-11 items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <h1 className="truncate text-callout font-semibold text-ink">{title}</h1>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] ${tone.className}`}
        >
          <span aria-hidden className="size-1.5 rounded-full bg-current" />
          {tone.label}
        </span>
        <span className="sr-only">{reference}</span>
      </div>

      {canExport ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={onExport}
          disabled={exporting}
          loading={exporting}
          aria-label="Export schedule"
          title="Download the indicative schedule"
          icon={<DownloadSimple aria-hidden className="size-4" />}
        />
      ) : null}
    </header>
  );
}
