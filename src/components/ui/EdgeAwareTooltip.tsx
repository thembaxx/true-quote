"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

/**
 * The value label for a slider track. It is centered over the thumb and
 * clamped inside the track at both ends, so it never leaves its container.
 * The hidden widest value reserves the width, so scrubbing does not jitter.
 */
export function EdgeAwareTooltip({
  valueText,
  widestText,
  x,
}: {
  valueText: string;
  widestText: string;
  /** Thumb position from 0 to 1. */
  x: number;
}) {
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState<number | null>(null);

  useEffect(() => {
    const bubble = bubbleRef.current;
    if (!bubble) return;
    const measure = () => setWidth(bubble.offsetWidth || null);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(bubble);
    return () => observer.disconnect();
  }, []);

  const tipWidth = width ? `${width}px` : "4rem";
  const clamped = Math.min(Math.max(x, 0), 1);

  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 h-7"
      style={
        {
          "--x": String(clamped),
          "--tip-w": tipWidth,
        } as CSSProperties
      }
    >
      <span
        ref={bubbleRef}
        style={{
          left: "clamp(0px, calc(12px + (100% - 24px) * var(--x) - var(--tip-w) / 2), calc(100% - var(--tip-w)))",
        }}
        className="absolute bottom-0 flex h-7 w-max max-w-full items-center justify-center rounded-control bg-ink px-2.5 text-caption font-semibold tabular-nums whitespace-nowrap text-canvas shadow-rest"
      >
        <span
          data-text={widestText}
          className="inline-grid justify-items-center after:invisible after:col-start-1 after:row-start-1 after:content-[attr(data-text)]"
        >
          <span className="col-start-1 row-start-1">{valueText}</span>
        </span>
      </span>
      <span
        style={{
          left: "clamp(8px, calc(12px + (100% - 24px) * var(--x) - 4px), calc(100% - 16px))",
        }}
        className="absolute -bottom-0.5 size-2 rotate-45 rounded-[1px] bg-ink"
      />
    </span>
  );
}
