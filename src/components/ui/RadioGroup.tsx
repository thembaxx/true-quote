"use client";

import { useId, type ReactNode } from "react";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * The desk's vertical radio group: one row per choice, a 44px target and a
 * spring-scaled dot indicator (Animate UI pattern, built natively on Motion).
 */
export function RadioGroup({
  value,
  onValueChange,
  label,
  className = "",
  children,
}: {
  value: string;
  onValueChange: (value: string) => void;
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <RadioGroupPrimitive.Root
      aria-label={label}
      value={value}
      onValueChange={onValueChange}
      className={cn("grid", className)}
    >
      {children}
    </RadioGroupPrimitive.Root>
  );
}

export function RadioOption({
  value,
  label,
  description,
  disabled = false,
  className = "",
}: {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  const reduce = useAppReducedMotion();
  return (
    <div
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-control py-2 transition-colors duration-micro ease-ui active:bg-inset/70",
        disabled && "opacity-60",
        className,
      )}
    >
      <RadioGroupPrimitive.Item
        id={id}
        value={value}
        disabled={disabled}
        asChild
      >
        <motion.button
          type="button"
          whileTap={disabled || reduce ? undefined : { scale: 0.9 }}
          transition={spring.snappy}
          className="grid size-5 shrink-0 place-items-center rounded-full border border-line-strong bg-shell transition-[border-color,background-color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=checked]:border-ink disabled:cursor-not-allowed"
        >
          <RadioGroupPrimitive.Indicator asChild>
            <motion.span
              initial={reduce ? false : { scale: 0 }}
              animate={{ scale: 1 }}
              transition={reduce ? { duration: 0 } : spring.snappy}
              className="block size-2.5 rounded-full bg-ink"
            />
          </RadioGroupPrimitive.Indicator>
        </motion.button>
      </RadioGroupPrimitive.Item>
      <label
        htmlFor={id}
        className={cn(
          "min-w-0 flex-1 text-body text-ink wrap-anywhere",
          disabled ? "cursor-not-allowed" : "cursor-pointer",
        )}
      >
        {label}
        {description && <span className="block text-ink-muted">{description}</span>}
      </label>
    </div>
  );
}
