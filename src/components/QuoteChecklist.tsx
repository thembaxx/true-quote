"use client";
import { useId, useState } from "react";
import { providerQuestionsFor } from "@/lib/provider-questions";
import type { DeskCategory } from "@/lib/categories";
import { Checkbox } from "@/components/ui/Checkbox";
/**
 * "Before you choose": the questions this row cannot answer itself, as a
 * checkable list. Every item is derived from the rate table's declared gaps
 * and the row's own catch (`providerQuestionsFor`); nothing is added, so a
 * product the tables do not know, with no catch to confirm, renders nothing
 * rather than a generic list. Ticking an item is the person's own record
 * that they confirmed it with the provider; it is never sent anywhere.
 */
export function QuoteChecklist({
  productId,
  category,
  finePrintCatch,
}: {
  productId: string;
  category: DeskCategory;
  finePrintCatch?: string;
}) {
  const questions = providerQuestionsFor(productId, category, finePrintCatch);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const baseId = useId();
  if (questions.length === 0) return null;
  const toggle = (topic: string, checked: boolean) =>
    setDone((prev) => {
      const next = new Set(prev);
      if (checked) next.add(topic);
      else next.delete(topic);
      return next;
    });
  return (
    <section
      data-quote-checklist=""
      aria-label="Before you choose"
      className="rounded-card border border-line/85 bg-shell p-4 sm:p-5 dark:border-line"
    >
      <h3 className="text-callout font-semibold text-ink">Before you choose</h3>
      <p className="mt-1 text-callout text-ink-muted">
        Confirm each point with the provider in writing. The rate table cannot confirm them.
      </p>
      <ul className="mt-2 flex flex-col divide-y divide-line/70">
        {questions.map(({ topic, question }, index) => {
          const textId = `${baseId}-q-${index}`;
          return (
            <li key={topic} className="flex min-h-11 items-start gap-2.5 py-2.5">
              <span className="mt-0.5">
                <Checkbox
                  checked={done.has(topic)}
                  onCheckedChange={(checked) => toggle(topic, checked)}
                  aria-labelledby={textId}
                />
              </span>
              <span id={textId} className="min-w-0 text-callout text-ink-muted">
                <span className="font-semibold text-ink">{topic}.</span> {question}
              </span>
            </li>
          );
        })}
      </ul>
      <p role="status" className="mt-1 text-footnote text-ink-subtle">
        {done.size === 0
          ? "Nothing confirmed yet."
          : `${done.size} of ${questions.length} confirmed with the provider.`}
      </p>
    </section>
  );
}
