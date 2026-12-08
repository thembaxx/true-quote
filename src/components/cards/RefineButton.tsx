"use client";

import { ArrowClockwise } from "@phosphor-icons/react";
import { useStreaming } from "@/components/streaming-context";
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
  return (
    <Button
      variant={variant}
      icon={<ArrowClockwise aria-hidden className="size-4" />}
      disabled={streaming}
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
