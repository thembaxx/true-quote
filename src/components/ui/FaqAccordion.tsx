"use client";

import { useId, useState, type ReactNode } from "react";
import { CaretDown } from "@phosphor-icons/react";

export interface FaqItem {
  question: string;
  /** One-line answer preview, always visible (support-centre teaser pattern). */
  teaser: string;
  answer: ReactNode;
}

/**
 * Answer-first FAQ accordion (Link support pattern, research doc 08 §3):
 * the teaser under each question is the short answer; expanding reveals
 * the detail in place. One item open at a time; height animates via the
 * shared .reveal grid transition, which reduced motion collapses.
 */
export function FaqAccordion({ items }: { items: readonly FaqItem[] }) {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const baseId = useId();

  return (
    <div className="squircle overflow-hidden rounded-sheet border border-line/60 bg-shell shadow-link-widget">
      {items.map((item, index) => {
        const open = openIndex === index;
        const buttonId = `${baseId}-q-${index}`;
        const panelId = `${baseId}-a-${index}`;
        return (
          <div key={item.question} className={index === 0 ? "" : "border-t border-line"}>
            <h3>
              <button
                type="button"
                id={buttonId}
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpenIndex(open ? null : index)}
                className="flex min-h-11 w-full items-center justify-between gap-4 rounded-mini px-5 py-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <span className="min-w-0">
                  <span className="block text-callout font-semibold leading-snug text-ink">
                    {item.question}
                  </span>
                  <span className="mt-1 block text-callout leading-snug text-ink-muted">
                    {item.teaser}
                  </span>
                </span>
                <CaretDown
                  aria-hidden
                  className={`size-4.5 shrink-0 text-ink-subtle transition-transform duration-short ease-ui ${open ? "rotate-180" : ""}`}
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              data-open={open}
              inert={!open}
              className="reveal"
            >
              <div className="px-5">
                <div className="max-w-[62ch] pb-5 text-body leading-relaxed text-ink-muted [&_a]:text-ink [&_a]:underline [&_a]:underline-offset-4">
                  {item.answer}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
