"use client";

import { useId, useState, type ReactNode } from "react";
import * as Switch from "@radix-ui/react-switch";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { duration, ease, press, spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * A quiet physical switch on the Radix switch behaviour. The track inks in
 * when checked, the thumb glides with spring physics, and the label text and
 * description stay in the row so the whole row toggles.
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
  const labelId = useId();
  const descriptionId = useId();
  const reduceMotion = useReducedMotion();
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
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      whileTap={!disabled ? press : undefined}
      transition={spring.snappy}
      className={cn(
        "group/toggle flex min-h-11 w-full items-center gap-3 rounded-control text-left focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-accent",
        disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer",
      )}
    >
      <span className="min-w-0 flex-1">
        <span id={labelId} className="block text-callout font-medium text-ink">
          {label}
        </span>
        {description && (
          <span id={descriptionId} className="mt-0.5 block text-footnote text-ink-subtle">
            {description}
          </span>
        )}
      </span>
      {trailing &&
        (typeof trailing === "string" ? (
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={trailing}
              initial={{ opacity: 0, filter: reduceMotion ? "blur(0px)" : "blur(2px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, filter: reduceMotion ? "blur(0px)" : "blur(2px)" }}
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
          if (!disabled) onChange(Boolean(next));
        }}
        onClick={(event) => event.stopPropagation()}
        aria-labelledby={labelId}
        aria-describedby={description ? descriptionId : undefined}
        className={cn(
          "relative inline-flex h-8 w-12 shrink-0 items-center rounded-full border p-[3px] transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          checked
            ? "justify-end border-ink bg-ink"
            : "justify-start border-line-strong bg-muted [@media(hover:hover)_and_(pointer:fine)]:group-hover/toggle:border-ink-subtle/60",
        )}
      >
        <Switch.Thumb asChild>
          <motion.span
            layout
            transition={keyboardModality ? { duration: 0 } : spring.snappy}
            className={cn(
              "block size-6 rounded-full transition-[scale,background-color] duration-micro ease-ui",
              !disabled && "group-active/toggle:scale-x-[1.16]",
              checked ? "origin-right bg-canvas" : "origin-left bg-surface-raised",
            )}
          />
        </Switch.Thumb>
      </Switch.Root>
    </motion.div>
  );
}
