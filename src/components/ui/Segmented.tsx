"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import * as RadioGroup from "@radix-ui/react-radio-group";
import { AnimatePresence, motion, useReducedMotion, useReducedMotionConfig } from "motion/react";
import { duration, ease, spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface SegmentOption<V extends string> {
  value: V;
  label: string;
  /** Shown before the label; `activeIcon` replaces it while selected. */
  icon?: ReactNode;
  activeIcon?: ReactNode;
}

/**
 * A row of two or three mutually exclusive choices with a spring-gliding
 * indicator thumb. Works like a radio group: one tab stop, arrow keys to move.
 * The track takes the spec's 36px tab-toggle radius; the thumb inside
 * it is a full pill, the spec's nested-pill hierarchy.
 */
export function Segmented<V extends string>({
  value,
  onValueChange,
  options,
  label,
  className = "",
}: {
  value: V;
  onValueChange: (value: V) => void;
  options: readonly SegmentOption<V>[];
  label: string;
  className?: string;
}) {
  const layoutId = useId();
  const reduceConfig = useReducedMotionConfig();
  const reduceMedia = useReducedMotion();
  const reduce = Boolean(reduceConfig || reduceMedia);
  // Input modality, tracked in the capture phase so the render that changes
  // the selection already knows how it was triggered: the thumb glides for
  // pointer/touch selection but lands instantly for keyboard selection —
  // keyboard-initiated changes never animate.
  const [keyboardModality, setKeyboardModality] = useState(false);

  return (
    <RadioGroup.Root
      aria-label={label}
      value={value}
      onValueChange={(next) => onValueChange(next as V)}
      onPointerDownCapture={() => setKeyboardModality(false)}
      onKeyDownCapture={(event: KeyboardEvent) => {
        if (
          event.key === "ArrowLeft" ||
          event.key === "ArrowRight" ||
          event.key === "ArrowUp" ||
          event.key === "ArrowDown" ||
          event.key === "Home" ||
          event.key === "End" ||
          event.key === "Enter" ||
          event.key === " "
        ) {
          setKeyboardModality(true);
        }
      }}
      className={cn(
        "inline-flex min-h-11 items-center gap-0.5 rounded-pill-tab border border-line/90 bg-inset p-1",
        className,
      )}
    >
      {options.map((option) => {
        const checked = value === option.value;
        return (
          <RadioGroup.Item
            key={option.value}
            value={option.value}
            className={cn(
              "relative inline-flex min-h-11 cursor-pointer select-none items-center justify-center rounded-pill px-3.5 text-footnote transition-[color,transform] duration-micro ease-ui active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
              checked
                ? "text-accent"
                : "text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink",
            )}
          >
            {checked && (
              <motion.span
                layoutId={`segmented-${layoutId}`}
                aria-hidden
                transition={reduce || keyboardModality ? { duration: 0 } : spring.snappy}
                className="absolute inset-0 rounded-pill border border-line/90 bg-shell shadow-[inset_0_1px_0_rgb(255_255_255_/_0.65)] dark:shadow-[inset_0_1px_0_rgb(255_255_255_/_0.07)]"
              />
            )}
            {/* Press feedback lives on the item itself (active:scale above):
                a second whileTap spring here compounded to ~0.94. */}
            <span className="relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap">
              {(option.icon || option.activeIcon) && (
                <AnimatePresence initial={false} mode="popLayout">
                  <motion.span
                    key={checked && option.activeIcon ? "active" : "regular"}
                    initial={{ opacity: 0, filter: reduce ? "blur(0px)" : "blur(2px)" }}
                    animate={{ opacity: 1, filter: "blur(0px)" }}
                    exit={{ opacity: 0, filter: reduce ? "blur(0px)" : "blur(2px)" }}
                    transition={{
                      duration: reduce || keyboardModality ? 0 : duration.micro,
                      ease: ease.out,
                    }}
                    className="inline-flex"
                  >
                    {checked && option.activeIcon ? option.activeIcon : option.icon}
                  </motion.span>
                </AnimatePresence>
              )}
              {/* Shared grid cell with a hidden bold copy reserves the
                  selected width, so changing weight never nudges the thumb
                  or the neighbouring labels. */}
              <span className="inline-grid">
                <span
                  className={cn(
                    "col-start-1 row-start-1",
                    checked ? "font-semibold" : "font-medium",
                  )}
                >
                  {option.label}
                </span>
                <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">
                  {option.label}
                </span>
              </span>
            </span>
          </RadioGroup.Item>
        );
      })}
    </RadioGroup.Root>
  );
}
