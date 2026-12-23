"use client";

import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { dispatchFillIntent } from "@/lib/refine-event";
import { ArrowRight } from "@phosphor-icons/react";

export function NewChatSuggestions({ ready = true }: { ready?: boolean }) {
  return (
    <div className="mt-5" data-new-chat-suggestions>
      <div className="grid gap-x-3 sm:grid-cols-2" aria-label="Example comparisons" role="group">
        {ENTRY_SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion.id}
            type="button"
            disabled={!ready}
            className="group flex min-h-14 items-center justify-between gap-3 text-start text-body text-ink active:text-accent disabled:opacity-50"
            onClick={() => dispatchFillIntent(suggestion.prompt, false)}
          >
            <span>{suggestion.label}</span>
            <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-muted" />
          </button>
        ))}
      </div>
    </div>
  );
}
