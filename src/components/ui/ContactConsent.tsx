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
      <p className="text-title-3 font-bold text-ink">{heading}</p>

      <dl className="mt-4 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface-raised">
        {lines.map((line) => (
          <div key={line.label} className="flex items-baseline justify-between gap-4 px-4 py-3">
            <dt className="shrink-0 text-callout text-ink-muted">{line.label}</dt>
            <dd
              className={`text-right text-callout ${
                line.emphasis ? "font-semibold text-ink" : "text-ink"
              }`}
            >
              {line.value}
            </dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 text-callout text-ink-muted">
        Only these details are shared, and only with the provider you choose. Decline and nothing is
        sent.
      </p>

      <div className="mt-5 flex gap-3">
        <Button variant="secondary" size="md" className="h-14 flex-1" onClick={onDecline}>
          Decline
        </Button>
        <Button variant="primary" size="md" className="h-12 flex-1 rounded-full !bg-[#0A3361] !text-white shadow-[0_10px_28px_-8px_rgba(17,19,21,0.10),0_2px_6px_rgba(17,19,21,0.04)] hover:!bg-[#0A3361]/90" onClick={onApprove}>
          Approve
        </Button>
      </div>
    </div>
  );
}
