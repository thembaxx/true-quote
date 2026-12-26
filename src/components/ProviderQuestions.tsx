"use client";

import { useState } from "react";
import { Copy } from "@phosphor-icons/react/dist/csr/Copy";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { providerQuestionsFor } from "@/lib/provider-questions";
import type { DeskCategory } from "@/lib/categories";

/**
 * The provider call sheet on an offer detail: questions derived from the
 * rate table's own declared gaps and the row's catch. Copyable in one tap so
 * a person can take them to a scheme, insurer or lender call.
 */
export function ProviderQuestions({
  productId,
  category,
  finePrintCatch,
  className = "",
}: {
  productId: string;
  category: DeskCategory;
  finePrintCatch?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState<"copied" | "failed" | null>(null);
  const questions = providerQuestionsFor(productId, category, finePrintCatch);
  if (questions.length === 0) return null;

  const copy = async () => {
    const text = questions.map(({ topic, question }) => `${topic}: ${question}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
  };

  return (
    <details data-provider-questions="" className={className}>
      <summary className="min-h-11 cursor-pointer py-2 text-callout font-medium text-accent underline-offset-4 transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        Ask the provider
      </summary>
      <div className="mt-1 rounded-row border border-line bg-inset px-3.5 py-3">
        <ul className="flex list-disc flex-col gap-2 pl-4 text-callout text-ink-muted">
          {questions.map(({ topic, question }) => (
            <li key={topic}>
              <span className="font-semibold text-ink">{topic}.</span> {question}
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => void copy()}
          className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-control px-1 text-callout font-medium text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {copied === "copied" ? (
            <Check aria-hidden className="size-4" weight="bold" />
          ) : (
            <Copy aria-hidden className="size-4" />
          )}
          Copy questions
        </button>
        {copied === "copied" && (
          <p role="status" className="text-footnote text-ink-muted">
            Questions copied. They carry no household details.
          </p>
        )}
        {copied === "failed" && (
          <p role="status" className="text-footnote text-catch">
            Copy did not work on this device. Select the questions and copy them.
          </p>
        )}
      </div>
    </details>
  );
}
