"use client";

import { Car, CreditCard, Heartbeat, HandCoins } from "@phosphor-icons/react";
import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { dispatchFillIntent } from "@/lib/refine-event";

const icons = {
  "medical-aid": Heartbeat,
  "car-cover": Car,
  "personal-loan": HandCoins,
  "credit-card": CreditCard,
};

export function NewChatSuggestions({ ready = true }: { ready?: boolean }) {
  return (
    <div data-new-chat-suggestions aria-label="Example comparisons" role="group">
      {ENTRY_SUGGESTIONS.map(({ id, label, prompt }) => {
        const Symbol = icons[id];
        return (
          <button
            key={id}
            type="button"
            disabled={!ready}
            onClick={() => dispatchFillIntent(prompt, false)}
          >
            <Symbol aria-hidden weight="duotone" className="size-5 shrink-0 text-ink-muted" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
