"use client";

import { forwardRef, type ComponentProps } from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { press, spring } from "@/lib/motion";

/** Adapted from easyui.site "Press Button" (motion/react, light tokens only). */
export type PressButtonVariant = "primary" | "secondary" | "outline";

const VARIANT: Record<PressButtonVariant, string> = {
  primary:
    "bg-accent-fill text-on-accent [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-accent-deep disabled:bg-muted disabled:text-ink-faint",
  secondary:
    "border border-line bg-surface text-ink [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:border-accent/60 [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-accent-soft/40 disabled:text-ink-faint",
  outline:
    "border border-accent/40 bg-transparent text-accent [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:border-accent/60 [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-accent/[0.07] disabled:border-line disabled:text-ink-faint",
};

export interface PressButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: PressButtonVariant;
  fullWidth?: boolean;
  children?: ComponentProps<"span">["children"];
}

/** Presses with the shared press token and settles with the snappy spring. */
export const PressButton = forwardRef<HTMLButtonElement, PressButtonProps>(function PressButton(
  { variant = "primary", fullWidth = false, className = "", children, type = "button", ...props },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type={type}
      whileTap={press}
      transition={spring.snappy}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-footnote font-medium transition-[background-color,border-color,color] duration-micro ease-ui select-none disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${VARIANT[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
});
