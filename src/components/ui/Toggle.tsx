"use client";

import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { useId, type ReactNode } from "react";

/**
 * A quiet physical switch on the ui-sdk switch behaviour. The track inks in
 * when checked, the thumb slides with a short ease, and the label text and
 * description stay in the label element so the whole row toggles.
 */
export function Toggle({
  checked,
  onChange,
  label,
  description,
  trailing,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  /** Content revealed to the right of the label, e.g. a status word. */
  trailing?: ReactNode;
  /** A recorded decision is final; the switch stays readable but cannot change. */
  disabled?: boolean;
}) {
  const descriptionId = useId();

  return (
    <label
      className={"group/toggle flex min-h-11 w-full items-center gap-3 rounded-control text-left focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-accent " +
        (disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer")}
      // ::after extends the hit target over the whole row.
      data-toggle=""
    >
      <span className="min-w-0 flex-1">
        <span className="block text-callout text-ink">{label}</span>
        {description && (
          <span id={descriptionId} className="mt-0.5 block text-footnote text-ink-subtle">
            {description}
          </span>
        )}
      </span>
      {trailing && <span className="shrink-0 text-footnote text-ink-muted">{trailing}</span>}
      <Switch
        checked={checked}
        disabled={disabled}
        onCheckedChange={(next) => {
          if (!disabled) onChange(Boolean(next));
        }}
        aria-describedby={description ? descriptionId : undefined}
        className={`relative inline-flex h-8 w-12 shrink-0 items-center rounded-full border transition-colors duration-micro ease-ui ${
          checked
            ? "border-accent-fill bg-accent-fill"
            : "border-line-strong bg-muted group-hover/toggle:border-ink-subtle/60"
        }`}
      >
        <SwitchThumb
          className="block size-6 translate-x-1 rounded-full bg-surface shadow-[0_1px_3px_rgb(23_22_15/0.25)] transition-transform duration-short ease-inout data-checked:translate-x-5 rtl:-translate-x-1 rtl:data-checked:-translate-x-5"
        />
      </Switch>
    </label>
  );
}