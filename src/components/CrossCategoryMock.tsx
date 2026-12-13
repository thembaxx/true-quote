"use client";

import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { juxtaposeParts, type CrossCategoryPart } from "@/lib/cross-category-mock";

/**
 * Stated-objective mock for the household panel (app chrome, behind
 * NEXT_PUBLIC_BET_CROSS_CATEGORY=1). The reader states what they value most
 * in their own words; on submit or blur the parts sit beside that wording
 * exactly as priced, with no overall rank claimed.
 */
export function CrossCategoryMock({ parts }: { parts: readonly CrossCategoryPart[] }) {
  const inputId = useId();
  const [objective, setObjective] = useState("");
  const [submitted, setSubmitted] = useState("");
  const lines = juxtaposeParts(parts, submitted);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(objective);
  };

  return (
    <div className="flex flex-col gap-3 rounded-row border border-line bg-page/55 px-4 py-4">
      <form onSubmit={submit} className="flex flex-col gap-2">
        <label htmlFor={inputId} className="text-callout font-medium text-ink">
          What do you value most?
        </label>
        <div className="flex flex-wrap items-start gap-2">
          <input
            id={inputId}
            type="text"
            autoComplete="off"
            value={objective}
            onChange={(event) => setObjective(event.target.value)}
            onBlur={() => setSubmitted(objective)}
            className="min-h-11 min-w-0 flex-1 rounded-input border border-line bg-shell/80 px-4 text-callout text-ink shadow-rest placeholder:text-ink-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          />
          <Button type="submit" variant="secondary" size="sm">
            Show side by side
          </Button>
        </div>
      </form>
      {lines && (
        <ul aria-label="Parts beside your stated objective" className="flex flex-col gap-2">
          {lines.map((line, index) => (
            <li key={`${index}:${line}`} className="text-callout text-ink">
              {line}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
