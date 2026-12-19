"use client";

import { forwardRef, type ComponentProps, type ReactNode } from "react";
import { CircleNotch } from "@phosphor-icons/react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useReducedMotionConfig,
  type HTMLMotionProps,
} from "motion/react";
import { duration, ease, press, spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline" | "brand";
export type ButtonSize = "sm" | "md";

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    "bg-accent-fill text-on-accent shadow-[inset_0_1px_0_rgb(255_255_255_/_0.14)] [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-accent-deep disabled:bg-muted disabled:text-ink-faint disabled:shadow-none",
  secondary:
    "border border-line-strong bg-surface text-ink [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:border-accent [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-accent-soft/40 disabled:border-line disabled:text-ink-faint",
  ghost:
    "bg-transparent text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:text-ink disabled:text-ink-faint/60",
  danger:
    "bg-warn text-canvas [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-warn/85 disabled:bg-muted disabled:text-ink-faint",
  /** Accent-outlined commit (shortlist from a live row): the action reads
   * as the accent without filling the row the way primary would. */
  outline:
    "border border-accent/40 bg-transparent text-accent [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:border-accent/60 [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-accent/[0.07] disabled:border-line disabled:text-ink-faint",
  /** Navy pill CTA from the DESIGN.md spec: the decisive exit on every card. */
  brand:
    "!rounded-full !bg-[#0A3361] text-white shadow-[0_10px_28px_-8px_rgba(17,19,21,0.10),0_2px_6px_rgba(17,19,21,0.04)] [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:!bg-[#0A3361]/90 disabled:!bg-muted disabled:text-ink-faint",
};

/**
 * Sizes. The visual heights differ but the hit target never drops below 44px:
 * `sm` is a full 44px control, not a smaller visual box with negative margins.
 * `md` is the desk's tall pill: 48px (min-h-12) with 24px horizontal
 * padding, held over the spec's captured ~44px pills on their 12px
 * padding; `sm` takes the subtle pill's 16px horizontal padding at the
 * 44px floor the desk holds everywhere.
 */
const SIZE: Record<ButtonSize, string> = {
  sm: "min-h-11 px-4 gap-1.5 text-footnote",
  md: "min-h-12 px-6 gap-2 text-callout",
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
  const reduceConfig = useReducedMotionConfig();
  const reduceMedia = useReducedMotion();
  const reduceMotion = Boolean(reduceConfig || reduceMedia);
  // The leading slot crossfades icon <-> spinner under a 2px blur mask, so
  // the swap reads as one surface morphing instead of two glyphs trading
  // places. Reduced motion drops the blur and keeps the opacity fade.
  const blur = reduceMotion ? "blur(0px)" : "blur(2px)";
  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={blocked}
      aria-busy={loading || undefined}
      whileTap={blocked || reduceMotion ? undefined : press}
      transition={spring.snappy}
      className={cn(
        "relative inline-flex select-none items-center justify-center rounded-control font-medium transition-[background-color,border-color,color] duration-micro ease-ui disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        SIZE[size],
        VARIANT[variant],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    >
      {(loading || (icon != null && icon !== false)) && (
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={loading ? "loading" : "icon"}
            aria-hidden
            initial={{ opacity: 0, filter: blur }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, filter: blur }}
            transition={{ duration: duration.micro, ease: ease.out }}
            className="grid place-items-center"
          >
            {loading ? (
              <CircleNotch
                aria-hidden
                className="size-4 animate-spin [animation-duration:700ms]"
                weight="bold"
              />
            ) : (
              icon
            )}
          </motion.span>
        </AnimatePresence>
      )}
      {children != null && children !== false && <span className="contents">{children}</span>}
    </motion.button>
  );
});
