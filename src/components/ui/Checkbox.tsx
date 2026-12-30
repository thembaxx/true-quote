"use client";

import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * The desk's checkbox: a Radix checkbox with a Phosphor check icon that pops in
 * and snappy press feedback. The button stays 44px across around a smaller
 * visible box.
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
          "relative grid size-11 shrink-0 place-items-center rounded-control text-on-accent before:absolute before:size-6 before:rounded-[6px] before:border before:border-line-strong before:bg-shell before:transition-colors before:duration-micro before:ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=checked]:before:border-accent-fill data-[state=checked]:before:bg-accent-fill disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <CheckboxPrimitive.Indicator asChild>
          <motion.span
            aria-hidden
            className="relative grid place-items-center text-on-accent"
            initial={reduce ? false : { scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={reduce ? { duration: 0 } : { duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
          >
            <Check className="size-4" weight="bold" />
          </motion.span>
        </CheckboxPrimitive.Indicator>
      </motion.button>
    </CheckboxPrimitive.Root>
  );
}
