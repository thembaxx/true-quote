"use client";

import { ArrowUpRight } from "@phosphor-icons/react/dist/csr/ArrowUpRight";
import { useDeskBusy, useStreaming } from "@/components/streaming-context";
import { Button } from "@/components/ui/Button";
import { dispatchRefineQuery } from "@/lib/refine-event";

/**
 * A generated follow-up. Pressing it sends `promptText` as the person's next
 * message, through the same intake guard as typed input. When the spec binds
 * the press event to the refineQuery catalog action, the registry handler
 * makes the same dispatch; unbound, the button dispatches directly.
 */
export function RefineButton({
  label,
  promptText,
  variant = "secondary",
  onPress,
}: {
  label: string;
  promptText: string;
  variant?: "primary" | "secondary";
  /** Present only when the element carries an on.press action binding. */
  onPress?: () => void;
}) {
  const streaming = useStreaming();
  // Desk-busy covers runs started after this turn rendered: an older turn's
  // follow-up must look as unavailable as the desk's refusal would make it,
  // never enabled-but-silent. (Bound catalog actions still queue into the
  // composer at the desk instead of dropping.)
  const deskBusy = useDeskBusy();
  return (
    <Button
      variant={variant}
      icon={<ArrowUpRight aria-hidden className="size-4" weight="bold" />}
      disabled={streaming || deskBusy}
      onClick={() => {
        if (onPress) onPress();
        else dispatchRefineQuery(promptText);
      }}
      aria-label={label}
    >
      {label}
    </Button>
  );
}
