"use client";

import { useId, useState, type ReactNode } from "react";
import * as Switch from "@radix-ui/react-switch";
import { AnimatePresence, motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { triggerHaptic } from "@/lib/haptics";
import { duration, ease, spring } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { FieldHint } from "./FieldHint";

/**
 * A quiet physical switch on the Radix switch behaviour. The track inks in
 * when checked, the thumb glides with spring physics, and the label text and
 * moves the switch. Optional help stays in a tooltip beside the label.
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
  description?: string;
  /** Content revealed to the right of the label, e.g. a status word. */
  trailing?: ReactNode;
  /** A recorded decision is final; the switch stays readable but cannot change. */
  disabled?: boolean;
}) {
  const labelId = useId();
  const reduceMotion = useAppReducedMotion();
  // Keyboard toggles (Space on the switch) land instantly: no thumb glide,
  // no trailing-word crossfade — the Segmented pattern.
  const [keyboardModality, setKeyboardModality] = useState(false);

  return (
    <motion.div
      data-toggle=""
      onPointerDownCapture={() => setKeyboardModality(false)}
      onKeyDownCapture={(event) => {
        if (event.key === " " || event.key === "Enter") setKeyboardModality(true);
      }}
      onClick={(event) => {
        if (!disabled && !(event.target as HTMLElement).closest("button")) {
          onChange(!checked);
          triggerHaptic("tick");
        }
      }}
      className={cn(
        "group/toggle flex min-h-11 w-full items-center gap-3 rounded-control text-left focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-accent",
        disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer",
      )}
    >
      <span className="flex min-w-0 flex-1 items-center gap-1">
        <span id={labelId} className="text-callout font-medium text-ink">
          {label}
        </span>
        {description && (
          <FieldHint label={typeof label === "string" ? label : "Setting"} text={description} />
        )}
      </span>
      {trailing &&
        (typeof trailing === "string" ? (
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={trailing}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{
                duration: reduceMotion || keyboardModality ? 0 : duration.micro,
                ease: ease.out,
              }}
              className="shrink-0 text-caption text-ink-muted"
            >
              {trailing}
            </motion.span>
          </AnimatePresence>
        ) : (
          <span className="shrink-0 text-caption text-ink-muted">{trailing}</span>
        ))}
      <Switch.Root
        checked={checked}
        disabled={disabled}
        onCheckedChange={(next) => {
          if (!disabled) {
            onChange(Boolean(next));
            triggerHaptic("tick");
          }
        }}
        onClick={(event) => event.stopPropagation()}
        aria-labelledby={labelId}
        className="relative inline-flex h-11 w-[50px] shrink-0 items-center rounded-full px-[3px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <span
          aria-hidden
          className={cn(
            "absolute inset-x-0 h-[30px] rounded-full transition-colors duration-micro ease-ui",
            checked ? "bg-accent-fill" : "bg-line-strong",
          )}
        />
        <Switch.Thumb asChild>
          <motion.span
            initial={false}
            animate={{ transform: checked ? "translateX(20px)" : "translateX(0px)" }}
            transition={reduceMotion || keyboardModality ? { duration: 0 } : spring.snappy}
            className={cn(
              "relative block size-6 rounded-full transition-[scale,background-color] duration-micro ease-ui",
              !disabled && !reduceMotion && "group-active/toggle:scale-x-[1.16]",
              checked ? "origin-right bg-on-accent" : "origin-left bg-shell",
            )}
          />
        </Switch.Thumb>
      </Switch.Root>
    </motion.div>
  );
}
