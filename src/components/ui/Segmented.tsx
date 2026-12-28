"use client";

import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import * as RadioGroup from "@radix-ui/react-radio-group";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { IconSwap } from "@/components/ui/IconSwap";
import { spring } from "@/lib/motion";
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
  const reduce = useAppReducedMotion();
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
        "inline-flex min-h-11 items-center gap-0.5 rounded-pill-tab bg-inset p-1",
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
                className="absolute inset-0 rounded-pill border border-accent bg-shell shadow-rest"
              />
            )}
            {/* Press feedback lives on the item itself (active:scale above):
                a second whileTap spring here compounded to ~0.94. */}
            {/* Weight without reflow (Fluid Functionalism): an invisible copy
                at the heaviest weight reserves the width while the visible
                label interpolates its weight; the icon swaps in one cell. */}
            <span className="relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap">
              <span
                aria-hidden="true"
                className="invisible inline-flex items-center gap-1.5 font-semibold"
              >
                {(option.icon || option.activeIcon) && (
                  <span className="inline-flex">{option.icon ?? option.activeIcon}</span>
                )}
                <span className="segmented-label-ghost" data-label={option.label} />
              </span>
              <span className="absolute inset-0 inline-flex items-center justify-center gap-1.5">
                {(option.icon || option.activeIcon) &&
                  (option.icon && option.activeIcon ? (
                    <IconSwap
                      active={checked}
                      on={option.activeIcon}
                      off={option.icon}
                      instant={reduce || keyboardModality}
                    />
                  ) : (
                    <span className="inline-flex">
                      {checked && option.activeIcon ? option.activeIcon : option.icon}
                    </span>
                  ))}
                <span
                  className="segmented-label font-medium"
                  data-active={checked}
                  data-instant={reduce || keyboardModality}
                >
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
