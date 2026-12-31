"use client";

import {
  forwardRef,
  type ComponentProps,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { CircleNotch } from "@phosphor-icons/react/dist/csr/CircleNotch";
import { AnimatePresence, motion, type HTMLMotionProps } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { duration, ease, spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "outline" | "brand";
export type ButtonSize = "sm" | "md";

const VARIANT: Record<ButtonVariant, string> = {
  primary:
    "bg-accent-fill text-on-accent [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-accent-deep disabled:bg-muted disabled:text-ink-faint aria-disabled:bg-muted aria-disabled:text-ink-faint disabled:shadow-none aria-disabled:shadow-none",
  secondary:
    "border border-line bg-surface text-ink [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-inset disabled:border-line disabled:text-ink-faint aria-disabled:border-line aria-disabled:text-ink-faint",
  ghost:
    "bg-transparent text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:text-ink disabled:text-ink-faint/60 aria-disabled:text-ink-faint/60",
  danger:
    "bg-warn text-on-warn [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-warn/85 disabled:bg-muted disabled:text-ink-faint aria-disabled:bg-muted aria-disabled:text-ink-faint",
  /** Outlined commit (shortlist from a live row): reads clearly without
   * filling the row or competing with the single primary button. */
  outline:
    "border border-line-strong bg-transparent text-ink [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-inset disabled:border-line disabled:text-ink-faint aria-disabled:border-line aria-disabled:text-ink-faint",
  /** Brand action on comparison cards. */
  brand:
    "bg-accent-fill text-on-accent [@media(hover:hover)_and_(pointer:fine)]:enabled:hover:bg-accent-deep disabled:bg-muted disabled:text-ink-faint aria-disabled:bg-muted aria-disabled:text-ink-faint",
};

/**
 * Sizes. The visual heights differ but the hit target never drops below 44px:
 * `sm` is a full 44px control, not a smaller visual box with negative margins.
 * The 48px medium control has 24px horizontal padding. Small controls
 * keep 16px horizontal padding and a 44px minimum height.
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
    onClick,
    ...props
  },
  ref,
) {
  const blocked = disabled || loading;
  const reduceMotion = useAppReducedMotion();
  const pressScale = reduceMotion ? 1 : 0.97;
  const handleClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    if (loading) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    onClick?.(event);
  };
  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      aria-disabled={blocked || undefined}
      aria-busy={loading || undefined}
      whileTap={blocked || reduceMotion ? undefined : { scale: pressScale }}
      transition={spring.snappy}
      className={cn(
        "relative inline-flex select-none items-center justify-center whitespace-nowrap rounded-control font-medium transition-[transform] duration-micro ease-ui disabled:pointer-events-none aria-disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        SIZE[size],
        VARIANT[variant],
        fullWidth && "w-full",
        className,
      )}
      onClick={handleClick}
      {...props}
    >
      {(loading || (icon != null && icon !== false)) && (
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={loading ? "loading" : "icon"}
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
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
