"use client";

import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactElement,
  type FocusEvent,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "motion/react";
import { duration, ease } from "@/lib/motion";

/**
 * A brief explanation for an icon-only or non-obvious control. It supplements
 * the visible label and the accessible name — it never replaces either, and
 * it never carries a material term (a catch, excess or fee stays on the card
 * itself, per AGENTS.md).
 *
 * Shows on keyboard focus immediately and on hover after a short delay, on
 * hover-capable fine pointers only: a tap on touch already activates the
 * control, so a pre-tap tooltip there would be unreachable noise. Content is
 * wired to the trigger with `aria-describedby` while open. Rendered in a
 * portal so scrollers and sheets cannot clip it. Entry is a 120ms scale from
 * 0.97 out of the trigger edge; exit is instant (unmount on hide), and the
 * next tooltip in the same hover session opens instantly, so a toolbar reads
 * as one surface rather than a run of delayed popovers.
 */

type TriggerProps = {
  "aria-describedby"?: string;
  onMouseEnter?: (event: MouseEvent) => void;
  onMouseLeave?: (event: MouseEvent) => void;
  onFocus?: (event: FocusEvent) => void;
  onBlur?: (event: FocusEvent) => void;
  disabled?: boolean;
};

const HOVER_DELAY_MS = 400;

/**
 * Instant-succession state, shared across every tooltip instance: once one
 * tooltip has been open (or closed within the last 600ms), hovering the next
 * trigger opens its tooltip immediately, with no delay and no animation
 * clock of its own beyond the entry scale. Moving along a toolbar of
 * icon-only controls then reads as one continuous surface instead of a
 * fresh 400ms wait per control. Module state is deliberate: the succession
 * is an app-wide hover session, not a property of any one trigger.
 */
let tooltipOpen = false;
let tooltipClosedAt = 0;
const INSTANT_WINDOW_MS = 600;

/**
 * The tooltip succession window, read on hover events, not during render.
 */
function successionWithinWindow(): boolean {
  return tooltipOpen || (tooltipClosedAt > 0 && Date.now() - tooltipClosedAt < INSTANT_WINDOW_MS);
}

function finePointer(): boolean {
  try {
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  } catch {
    return false;
  }
}

export function Tooltip({ label, children }: { label: string; children: ReactElement }) {
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [instant, setInstant] = useState(false);
  const [anchor, setAnchor] = useState<{ left: number; top: number; below: boolean } | null>(null);
  const tooltipId = useId();
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHover = useCallback(() => {
    if (hoverTimer.current) {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  }, []);

  const show = useCallback((trigger: HTMLElement, instantSuccession = false) => {
    setInstant(instantSuccession);
    const rect = trigger.getBoundingClientRect();
    const viewportWidth = window.innerWidth || rect.left * 2 + rect.width;
    const centre = rect.left + rect.width / 2;
    // Half the maximum tooltip width plus a 12px viewport gutter.
    const inset = Math.min(viewportWidth / 2, 256 / 2 + 12);
    const left = Math.min(Math.max(centre, inset), viewportWidth - inset);
    const below = rect.top < 72;
    setAnchor({ left, top: below ? rect.bottom + 8 : rect.top - 8, below });
    tooltipOpen = true;
    setOpen(true);
  }, []);

  const hide = useCallback(() => {
    clearHover();
    tooltipOpen = false;
    tooltipClosedAt = Date.now();
    setOpen(false);
  }, [clearHover]);

  // A trigger that scrolls away (sheet body, deck) must not leave its tooltip
  // floating where it used to be.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") hide();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", hide);
      window.removeEventListener("scroll", hide, true);
    };
  }, [open, hide]);

  useEffect(
    () => () => {
      clearHover();
      tooltipOpen = false;
      tooltipClosedAt = Date.now();
    },
    [clearHover],
  );

  const childProps = children.props as TriggerProps;
  const describedBy = open
    ? [childProps["aria-describedby"], tooltipId].filter(Boolean).join(" ")
    : childProps["aria-describedby"];

  // oxlint-disable react/refs -- the handlers below run on events, never during render
  // react-doctor-disable-next-line react-hooks-js/refs -- the handlers below run on events, never during render
  const trigger = cloneElement(children, {
    "aria-describedby": describedBy,
    onMouseEnter: (event: MouseEvent) => {
      childProps.onMouseEnter?.(event);
      clearHover();
      if (!finePointer() || childProps.disabled) return;
      const target = event.currentTarget as HTMLElement;
      // A tooltip is already up, or one just closed: show instantly. The
      // first tooltip of a hover session still waits out the delay.
      if (successionWithinWindow()) {
        show(target, true);
        return;
      }
      hoverTimer.current = setTimeout(() => show(target), HOVER_DELAY_MS);
    },
    onMouseLeave: (event: MouseEvent) => {
      childProps.onMouseLeave?.(event);
      hide();
    },
    onFocus: (event: FocusEvent) => {
      childProps.onFocus?.(event);
      if (!childProps.disabled) show(event.currentTarget as HTMLElement);
    },
    onBlur: (event: FocusEvent) => {
      childProps.onBlur?.(event);
      hide();
    },
  } as Partial<TriggerProps>);
  // oxlint-enable react/refs

  return (
    <>
      {trigger}
      {open &&
        anchor &&
        typeof document !== "undefined" &&
        createPortal(
          <motion.span
            id={tooltipId}
            role="tooltip"
            initial={
              reduceMotion
                ? { opacity: 0, x: "-50%", y: anchor.below ? "0%" : "-100%" }
                : {
                    opacity: 0,
                    scale: 0.97,
                    x: "-50%",
                    y: anchor.below ? "0%" : "-100%",
                  }
            }
            animate={
              reduceMotion
                ? { opacity: 1, x: "-50%", y: anchor.below ? "0%" : "-100%" }
                : {
                    opacity: 1,
                    scale: 1,
                    x: "-50%",
                    y: anchor.below ? "0%" : "-100%",
                  }
            }
            transition={{ duration: instant ? 0 : duration.micro, ease: ease.out }}
            className="pointer-events-none fixed z-[70] w-max max-w-[min(256px,calc(100vw-24px))] rounded-lg bg-ink px-3 py-2 wrap-anywhere text-caption font-medium text-canvas shadow-link-widget"
            style={{
              left: anchor.left,
              top: anchor.top,
              // Scales out of the trigger edge it sits against, never the centre.
              transformOrigin: anchor.below ? "top center" : "bottom center",
            }}
          >
            {label}
          </motion.span>,
          document.body,
        )}
    </>
  );
}
