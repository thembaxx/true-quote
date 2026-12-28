"use client";

import {
  useRef,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/**
 * One highlight per list, gliding from item to item under the pointer instead
 * of blinking off across the gaps (Fluid Functionalism). Items opt in with
 * `data-fluid-item`; the highlight lands on the nearest item's box, so a
 * pointer crossing a gap or padding never loses the target. Touch and keyboard
 * ignore it: keyboard focus keeps its own ring and never animates.
 */
export function FluidHover({
  className,
  children,
  onPointerMove,
  onPointerLeave,
  ...props
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLSpanElement>(null);

  const hide = () => {
    const highlight = highlightRef.current;
    if (highlight) highlight.dataset.visible = "false";
  };

  const move = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    const root = rootRef.current;
    const highlight = highlightRef.current;
    if (!root || !highlight) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>("[data-fluid-item]")).filter(
      (item) => item.getClientRects().length > 0,
    );
    if (items.length === 0) {
      hide();
      return;
    }
    const rootRect = root.getBoundingClientRect();
    const pointerX = event.clientX - rootRect.left;
    const pointerY = event.clientY - rootRect.top;
    let target: HTMLElement | null = null;
    let bestDistance = Infinity;
    for (const item of items) {
      const rect = item.getBoundingClientRect();
      const left = rect.left - rootRect.left;
      const top = rect.top - rootRect.top;
      if (
        pointerX >= left &&
        pointerX <= left + rect.width &&
        pointerY >= top &&
        pointerY <= top + rect.height
      ) {
        target = item;
        break;
      }
      // Empty rows and padding fall through to the nearest item's center, so
      // the highlight glides across gaps instead of switching off.
      const dx = Math.max(left - pointerX, 0, pointerX - (left + rect.width));
      const dy = Math.max(top - pointerY, 0, pointerY - (top + rect.height));
      const distance = Math.hypot(dx, dy * 0.6);
      if (distance < bestDistance) {
        bestDistance = distance;
        target = item;
      }
    }
    if (!target) {
      hide();
      return;
    }
    const rect = target.getBoundingClientRect();
    const firstAppearance = highlight.dataset.visible !== "true";
    highlight.style.transform = `translate3d(${Math.round(rect.left - rootRect.left)}px, ${Math.round(
      rect.top - rootRect.top,
    )}px, 0)`;
    highlight.style.width = `${rect.width}px`;
    highlight.style.height = `${rect.height}px`;
    highlight.style.borderRadius = getComputedStyle(target).borderRadius;
    if (firstAppearance) {
      // The first appearance fades in where the pointer is; only later moves
      // glide. Reading layout commits the transform before the transition turns on.
      void highlight.offsetWidth;
      highlight.dataset.visible = "true";
    }
  };

  return (
    <div
      ref={rootRef}
      className={cn("fluid-hover", className)}
      onPointerMove={(event) => {
        move(event);
        onPointerMove?.(event);
      }}
      onPointerLeave={(event) => {
        hide();
        onPointerLeave?.(event);
      }}
      {...props}
    >
      <span ref={highlightRef} aria-hidden="true" className="fluid-hover-highlight" />
      {children}
    </div>
  );
}
