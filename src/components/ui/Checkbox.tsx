"use client";

import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * The desk's checkbox: a Radix checkbox with an animated SVG stroke check draw
 * and snappy press feedback (Animate UI pattern, built natively on Motion).
 * The row it sits in owns the 44px target.
 */
export function Checkbox({
  checked,
  onCheckedChange,
  disabled = false,
  className = "",
  id,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
}) {
  const reduce = useAppReducedMotion();
  return (
    <CheckboxPrimitive.Root
      id={id}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      aria-describedby={ariaDescribedBy}
      checked={checked}
      onCheckedChange={(value) => onCheckedChange(value === true)}
      disabled={disabled}
      asChild
    >
      <motion.button
        type="button"
        whileTap={disabled || reduce ? undefined : { scale: 0.9 }}
        transition={spring.snappy}
        className={cn(
          "grid size-5 shrink-0 place-items-center rounded-[6px] border border-line-strong bg-shell text-on-accent transition-[background-color,border-color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=checked]:border-ink data-[state=checked]:bg-ink disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <CheckboxPrimitive.Indicator asChild>
          <svg aria-hidden viewBox="0 0 16 16" fill="none" className="size-3.5 text-canvas">
            <motion.path
              d="M3.25 8.5L6.5 11.75L12.75 4.75"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduce ? false : { pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={
                reduce
                  ? { duration: 0 }
                  : {
                      pathLength: { duration: 0.2, ease: [0.16, 1, 0.3, 1] },
                      opacity: { duration: 0.08 },
                    }
              }
            />
          </svg>
        </CheckboxPrimitive.Indicator>
      </motion.button>
    </CheckboxPrimitive.Root>
  );
}
