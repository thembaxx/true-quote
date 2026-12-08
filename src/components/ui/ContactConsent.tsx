"use client";

import { Button } from "@/components/ui/Button";

export interface ConsentLine {
  label: string;
  value: string;
  /** The catch row: semibold ink, never muted (lead with the catch). */
  emphasis?: boolean;
}

/**
 * Link-style approval sheet body (docs/research/link-by-stripe/03 §7):
 * itemised summary card, then a pinned Decline/Approve pair. Nothing is
 * shared until Approve; Decline is a first-class, equal-width choice.
 * Rendered inside <Sheet>, which owns presentation and dismissal.
 */
export function ContactConsent({
  heading,
  lines,
  onApprove,
  onDecline,
}: {
  heading: string;
  lines: ConsentLine[];
  onApprove: () => void;
  onDecline: () => void;
}) {
  return (
    <div>
      <p className="text-title-3 font-semibold leading-snug tracking-[-0.02em] text-ink">
        {heading}
      </p>

      <dl className="mt-4 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface-raised shadow-link-widget">
        {lines.map((line) => (
          <div key={line.label} className="flex items-baseline justify-between gap-4 px-4 py-3">
            <dt className="shrink-0 text-callout text-ink-muted">{line.label}</dt>
            <dd
              className={`text-right text-callout leading-snug ${
                line.emphasis ? "font-semibold text-ink" : "text-ink"
              }`}
            >
              {line.value}
            </dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 text-callout leading-relaxed text-ink-muted">
        Only these details are shared, and only with the provider you choose. Decline and nothing is
        sent.
      </p>

      <div className="mt-5 flex gap-3">
        <Button variant="secondary" size="md" className="h-14 flex-1" onClick={onDecline}>
          Decline
        </Button>
        <Button variant="primary" size="md" className="h-14 flex-1" onClick={onApprove}>
          Approve
        </Button>
      </div>
    </div>
  );
}
