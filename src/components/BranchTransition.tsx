"use client";

import type { ReactNode } from "react";
import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { GitBranch } from "@phosphor-icons/react/dist/csr/GitBranch";
import { motion } from "motion/react";
import type { Branch, BranchDirection, BranchTransition } from "@/lib/branches";
import { EASE_EDITORIAL, SPRING_TACTILE, duration, press, spring } from "@/lib/motion";
import { useAppReducedMotion } from "@/components/motion/primitives";

function offsetForDirection(direction: BranchDirection): number {
  switch (direction) {
    case "fork":
    case "forward":
      return 28;
    case "back":
      return -28;
    case "sibling-next":
      return 16;
    case "sibling-prev":
      return -16;
  }
}

/**
 * Wraps the active comparison thread and plays a crisp, directional,
 * compositor-only slide + fade when switching between comparison branches.
 * Cold initial loads render immediately with zero entrance delay.
 */
export function BranchTransitionFrame({
  transition,
  children,
}: {
  transition: BranchTransition | null;
  children: ReactNode;
}) {
  const reduce = useAppReducedMotion();
  if (!transition) return <div className="min-w-0">{children}</div>;

  const dx = reduce ? 0 : offsetForDirection(transition.direction);
  const scale = reduce ? 1 : transition.direction === "fork" ? 0.985 : 0.992;

  return (
    <motion.div
      data-branch-direction={transition.direction}
      initial={{ opacity: 0, x: dx, scale }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      transition={
        reduce
          ? { duration: duration.micro, ease: EASE_EDITORIAL }
          : {
              ...SPRING_TACTILE,
              opacity: { duration: duration.short, ease: EASE_EDITORIAL },
            }
      }
      className="relative min-w-0 origin-top"
    >
      {children}
    </motion.div>
  );
}

/**
 * Persistent branch navigation strip shown above the thread whenever more
 * than one comparison branch exists. Pairs directional quick-switch controls
 * (Previous / Next / Back to original) with a subtle arrival sweep line.
 */
export function BranchBar({
  branches,
  chatId,
  transition,
  disabled,
  onSwitch,
}: {
  branches: readonly Branch[];
  chatId: string;
  transition: BranchTransition | null;
  disabled: boolean;
  onSwitch: (targetId: string) => void;
}) {
  const reduce = useAppReducedMotion();
  const currentIndex = branches.findIndex((b) => b.id === chatId);
  if (branches.length < 2 || currentIndex < 0) return null;

  const current = branches[currentIndex];
  const parent = current.parent ? branches.find((b) => b.id === current.parent) : undefined;
  const isOriginal = branches[0].id === chatId;
  const prev = currentIndex > 0 ? branches[currentIndex - 1] : null;
  const next = currentIndex < branches.length - 1 ? branches[currentIndex + 1] : null;

  const directionLabel =
    transition?.toId === chatId
      ? transition.direction === "fork"
        ? `Created branch ${current.name}`
        : `Switched to ${current.name}`
      : "";

  return (
    <motion.div
      initial={
        transition && !reduce ? { opacity: 0.4, y: -4 } : transition ? { opacity: 0 } : false
      }
      animate={{ opacity: 1, y: 0 }}
      transition={
        reduce
          ? { duration: duration.micro, ease: EASE_EDITORIAL }
          : { duration: duration.short, ease: EASE_EDITORIAL }
      }
      className="branch-arrival relative mb-2 overflow-hidden rounded-2xl border border-line/70 bg-inset/65 px-3 py-1.5 text-body"
    >
      {transition && transition.toId === chatId && !reduce && (
        <motion.span
          aria-hidden
          initial={{ scaleX: 0, opacity: 1 }}
          animate={{ scaleX: 1, opacity: 0 }}
          transition={{
            scaleX: { duration: duration.short * 1.4, ease: EASE_EDITORIAL },
            opacity: {
              duration: duration.short,
              delay: duration.short * 1.1,
              ease: EASE_EDITORIAL,
            },
          }}
          className="pointer-events-none absolute inset-x-0 top-0 h-0.5 origin-left bg-accent"
        />
      )}

      {directionLabel && (
        <span className="sr-only" role="status" aria-live="polite">
          {directionLabel}
        </span>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <GitBranch aria-hidden className="size-4 shrink-0 text-ink-muted" weight="bold" />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink">
              {current.name}
              <span className="ml-2 text-caption font-normal tabular-nums text-ink-subtle">
                {currentIndex + 1} of {branches.length}
              </span>
            </p>
            {parent && (
              <p className="truncate text-caption text-ink-muted">
                From {parent.name}
                {current.turn ? `, reply ${current.turn}` : ""}
              </p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {prev && (
            <motion.button
              type="button"
              disabled={disabled}
              whileTap={disabled || reduce ? undefined : press}
              transition={spring.snappy}
              aria-label={`Previous branch: ${prev.name}`}
              title={`Open ${prev.name}`}
              onClick={() => onSwitch(prev.id)}
              className="inline-flex size-11 items-center justify-center rounded-full text-ink transition-colors duration-micro ease-ui disabled:opacity-40 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-shell focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <CaretLeft aria-hidden className="size-4" weight="bold" />
            </motion.button>
          )}
          {next && (
            <motion.button
              type="button"
              disabled={disabled}
              whileTap={disabled || reduce ? undefined : press}
              transition={spring.snappy}
              aria-label={`Next branch: ${next.name}`}
              title={`Open ${next.name}`}
              onClick={() => onSwitch(next.id)}
              className="inline-flex size-11 items-center justify-center rounded-full text-ink transition-colors duration-micro ease-ui disabled:opacity-40 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-shell focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <CaretRight aria-hidden className="size-4" weight="bold" />
            </motion.button>
          )}
          {!isOriginal && (
            <motion.button
              type="button"
              disabled={disabled}
              whileTap={disabled || reduce ? undefined : press}
              transition={spring.snappy}
              onClick={() => onSwitch(branches[0].id)}
              className="inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-footnote font-medium text-ink underline underline-offset-4 transition-colors duration-micro ease-ui disabled:opacity-40 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-shell focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Back to original
            </motion.button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
