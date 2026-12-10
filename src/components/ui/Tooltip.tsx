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
import { motion } from "motion/react";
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
 * portal so scrollers and sheets cannot clip it.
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

function finePointer(): boolean {
  try {
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  } catch {
    return false;
  }
}

export function Tooltip({ label, children }: { label: string; children: ReactElement }) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ left: number; top: number; below: boolean } | null>(null);
  const tooltipId = useId();
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHover = useCallback(() => {
    if (hoverTimer.current) {
      clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
  }, []);

  const show = useCallback((trigger: HTMLElement) => {
    const rect = trigger.getBoundingClientRect();
    const viewportWidth = window.innerWidth || rect.left * 2 + rect.width;
    const centre = rect.left + rect.width / 2;
    const left =
      viewportWidth > 288
        ? Math.min(Math.max(centre, 140), viewportWidth - 140)
        : viewportWidth / 2;
    const below = rect.top < 72;
    setAnchor({ left, top: below ? rect.bottom + 8 : rect.top - 8, below });
    setOpen(true);
  }, []);

  const hide = useCallback(() => {
    clearHover();
    setOpen(false);
  }, [clearHover]);

  // A trigger that scrolls away (sheet body, deck) must not leave its tooltip
  // floating where it used to be.
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);

  useEffect(() => clearHover, [clearHover]);

  const childProps = children.props as TriggerProps;
  const describedBy = open
    ? [childProps["aria-describedby"], tooltipId].filter(Boolean).join(" ")
    : childProps["aria-describedby"];

  // oxlint-disable-next-line react/refs -- the handlers below run on events, never during render
  const trigger = cloneElement(children, {
    "aria-describedby": describedBy,
    onMouseEnter: (event: MouseEvent) => {
      childProps.onMouseEnter?.(event);
      clearHover();
      if (!finePointer() || childProps.disabled) return;
      hoverTimer.current = setTimeout(
        () => show(event.currentTarget as HTMLElement),
        HOVER_DELAY_MS,
      );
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
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: duration.short, ease: ease.out }}
            className="pointer-events-none fixed z-[70] max-w-[16rem] rounded-control bg-ink px-2.5 py-1.5 text-caption font-medium text-canvas shadow-link-widget"
            style={{
              left: anchor.left,
              top: anchor.top,
              transform: anchor.below ? "translate(-50%, 0)" : "translate(-50%, -100%)",
            }}
          >
            {label}
          </motion.span>,
          document.body,
        )}
    </>
  );
}
