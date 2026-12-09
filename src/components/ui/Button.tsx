"use client";

import { forwardRef, type ComponentProps, type ReactNode } from "react";
import { CircleNotch } from "@phosphor-icons/react";
import { motion, type HTMLMotionProps } from "motion/react";
import { press, spring } from "@/lib/motion";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

/**
 * Variants. `primary` is the black pill: Cash Green is the canvas, never a
 * button fill on white, so the one dominant CTA is ink with canvas text
 * (white on ink in the dark appearance, by the same tokens). `secondary` is
 * a quiet outlined pill; `ghost` is text-only; `danger` is reserved for
 * destructive confirmation and does not exist on quote surfaces.
 */
const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-ink text-canvas enabled:hover:bg-ink/85 disabled:bg-muted disabled:text-ink-faint",
  secondary:
    "border border-edge bg-surface text-ink enabled:hover:border-accent/60 enabled:hover:bg-accent-soft/40 disabled:border-line disabled:text-ink-faint",
  ghost:
    "bg-transparent text-ink-muted enabled:hover:bg-muted enabled:hover:text-ink disabled:text-ink-faint/60",
  danger: "bg-warn text-canvas enabled:hover:bg-warn/85 disabled:bg-muted disabled:text-ink-faint",
};

/**
 * Sizes. The visual heights differ but the hit target never drops below 44px:
 * `sm` is a full 44px control, not a smaller visual box with negative margins.
 */
const SIZE: Record<ButtonSize, string> = {
  sm: "min-h-11 px-3.5 gap-1.5 text-footnote",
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
 * The one button. Presses to 0.99 (Link's pressed scale) and settles with spring.snappy.
 * A loading button keeps its label and adds a spinner, so its width and
 * accessible name stay stable while the work is pending.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    fullWidth = false,
    loading = false,
    icon,
    className = "",
    children,
    type = "button",
    disabled,
    ...props
  },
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
      className={`relative inline-flex select-none items-center justify-center rounded-control font-normal transition-[background-color,border-color,color] duration-150 ease-ui disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${SIZE[size]} ${VARIANT[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {loading ? <CircleNotch aria-hidden className="size-4 animate-spin" weight="bold" /> : icon}
      {children != null && children !== false && <span>{children}</span>}
    </motion.button>
  );
});
