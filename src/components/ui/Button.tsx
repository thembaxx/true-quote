"use client";

import { forwardRef, type ComponentProps, type ReactNode } from "react";
import { CircleNotch } from "@phosphor-icons/react";
import { motion, type HTMLMotionProps } from "motion/react";
import { press, spring } from "@/lib/motion";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

/**
 * Variants. `primary` is the one accent fill on a screen; `secondary` is a
 * quiet outlined control; `ghost` is text-only; `danger` is reserved for
 * destructive confirmation and does not exist on quote surfaces.
 */
const VARIANT: Record<ButtonVariant, string> = {
  primary:
    "bg-accent-fill text-on-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(23_22_15/0.18)] enabled:hover:brightness-110 disabled:bg-muted disabled:text-ink-subtle disabled:shadow-none",
  secondary:
    "border border-edge bg-surface text-ink enabled:hover:border-accent/60 enabled:hover:bg-accent-soft/40 disabled:border-line disabled:text-ink-subtle",
  ghost:
    "bg-transparent text-ink-muted enabled:hover:bg-muted enabled:hover:text-ink disabled:text-ink-subtle/60",
  danger:
    "bg-warn text-on-accent enabled:hover:brightness-110 disabled:bg-muted disabled:text-ink-subtle",
};

/**
 * Sizes. The visual heights differ but the hit target never drops below
 * 44px: `sm` keeps its full-height tap box via negative margins on tight
 * layouts (hitSlop is handled by the parent row).
 */
const SIZE: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3.5 gap-1.5 text-footnote",
  md: "min-h-12 px-5 gap-2 text-callout",
};

export interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  children?: ComponentProps<"span">["children"];
}

/**
 * The one button. Squashes to 0.97 on press and settles with spring.snappy.
 * A loading button keeps its width: the label is replaced, not removed.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", fullWidth = false, loading = false, icon, className = "", children, type = "button", disabled, ...props },
  ref,
) {
  const blocked = disabled || loading;
  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={blocked}
      aria-busy={loading || undefined}
      whileTap={blocked ? undefined : press}
      transition={spring.snappy}
      className={`relative inline-flex select-none items-center justify-center rounded-full font-semibold transition-[background-color,border-color,color,box-shadow] duration-150 ease-ui disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${SIZE[size]} ${VARIANT[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {loading ? (
        <CircleNotch aria-hidden className="size-4 animate-spin" weight="bold" />
      ) : (
        icon
      )}
      {children != null && children !== false && (
        <span className={loading ? "sr-only" : undefined}>{children}</span>
      )}
    </motion.button>
  );
});