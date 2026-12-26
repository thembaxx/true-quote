"use client";

import { knownGaps } from "@/lib/data-gaps";

/**
 * What the rate tables cannot confirm, shown as named gaps with the next step
 * that can still be taken. Absent data is never left as a blank row.
 */
export function KnownGaps({
  productId,
  category,
  className = "",
}: {
  productId: string;
  category: string;
  className?: string;
}) {
  const gaps = knownGaps(productId, category);
  if (gaps.length === 0) return null;
  return (
    <details data-known-gaps="" className={className}>
      <summary className="min-h-11 cursor-pointer py-2 text-callout font-semibold text-accent underline-offset-4 transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        What this does not confirm
      </summary>
      <ul className="mt-1 flex flex-col gap-2.5 rounded-row border border-line bg-inset px-3.5 py-3">
        {gaps.map((gap) => (
          <li key={gap.label}>
            <p className="text-caption font-semibold text-ink">{gap.label}</p>
            <p className="mt-0.5 text-pretty text-callout text-ink-muted">{gap.detail}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}
