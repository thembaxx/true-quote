"use client";

import { useId, type ReactNode } from "react";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { cn } from "@/lib/utils";

/**
 * The desk's vertical radio group: one row per choice, a 44px target and a
 * dot indicator. Radix owns roving focus and the radio roles; styling stays
 * on this project's tokens.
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
  return (
    <div
      className={cn(
        "flex min-h-11 items-center gap-3 py-2",
        disabled && "opacity-60",
        className,
      )}
    >
      <RadioGroupPrimitive.Item
        id={id}
        value={value}
        disabled={disabled}
        className="grid size-5 shrink-0 place-items-center rounded-full border border-line-strong bg-shell text-accent transition-[border-color,background-color] duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[state=checked]:border-accent disabled:cursor-not-allowed"
      >
        <RadioGroupPrimitive.Indicator className="block size-2.5 rounded-full bg-accent" />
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
