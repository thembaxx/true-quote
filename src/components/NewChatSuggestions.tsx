"use client";

import { Car } from "@phosphor-icons/react/dist/csr/Car";
import { CreditCard } from "@phosphor-icons/react/dist/csr/CreditCard";
import { Heartbeat } from "@phosphor-icons/react/dist/csr/Heartbeat";
import { HandCoins } from "@phosphor-icons/react/dist/csr/HandCoins";
import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { dispatchFillIntent } from "@/lib/refine-event";
import { triggerHaptic } from "@/lib/haptics";

const icons = {
  "medical-aid": Heartbeat,
  "car-cover": Car,
  "personal-loan": HandCoins,
  "credit-card": CreditCard,
};

export function NewChatSuggestions({
  ready = true,
  append = false,
}: {
  ready?: boolean;
  append?: boolean;
}) {
  return (
    <div data-new-chat-suggestions aria-label="Example comparisons" role="group">
      {ENTRY_SUGGESTIONS.map(({ id, label, prompt }) => {
        const Symbol = icons[id];
        return (
          <button
            key={id}
            type="button"
            disabled={!ready}
            onClick={() => {
              dispatchFillIntent(prompt, append);
              triggerHaptic();
            }}
          >
            <Symbol aria-hidden weight="duotone" className="size-5 shrink-0 text-ink-muted" />
            {label}
          </button>
        );
      })}
    </div>
  );
}
