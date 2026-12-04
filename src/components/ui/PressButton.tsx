"use client";

import { forwardRef, type ComponentProps } from "react";
import { motion, type HTMLMotionProps } from "motion/react";

/** Adapted from easyui.site "Press Button" (motion/react, light tokens only). */
export type PressButtonVariant = "primary" | "secondary" | "outline";

const VARIANT: Record<PressButtonVariant, string> = {
  primary:
    "bg-accent text-on-accent shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_1px_2px_rgb(23_22_15/0.18)] enabled:hover:bg-accent/90 disabled:bg-muted disabled:text-ink-subtle disabled:shadow-none",
  secondary:
    "border border-line bg-surface text-ink enabled:hover:border-accent/60 enabled:hover:bg-accent-soft/40 disabled:text-ink-subtle",
  outline:
    "border border-accent/40 bg-transparent text-accent enabled:hover:border-accent/60 enabled:hover:bg-accent/[0.07] disabled:border-line disabled:text-ink-subtle",
};

export interface PressButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: PressButtonVariant;
  fullWidth?: boolean;
  children?: ComponentProps<"span">["children"];
}

/** Squashes on press and settles with a small spring overshoot. */
export const PressButton = forwardRef<HTMLButtonElement, PressButtonProps>(function PressButton(
  { variant = "primary", fullWidth = false, className = "", children, type = "button", ...props },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type={type}
      whileTap={{ scaleX: 0.96, scaleY: 0.92 }}
      transition={{ type: "spring", stiffness: 380, damping: 30, mass: 0.5 }}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-control font-semibold transition-[transform,background-color,border-color,color,box-shadow] duration-150 ease-ui select-none disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${VARIANT[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {children}
    </motion.button>
  );
});
