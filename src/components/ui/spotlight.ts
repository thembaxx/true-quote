import type { PointerEvent } from "react";

/** Keeps the paper wash under the pointer without putting a per-frame render in React. */
export function trackSpotlight(event: PointerEvent<HTMLElement>) {
  if (event.pointerType === "touch") return;
  const bounds = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--spot-x", `${Math.round(event.clientX - bounds.left)}px`);
  event.currentTarget.style.setProperty("--spot-y", `${Math.round(event.clientY - bounds.top)}px`);
}

export function resetSpotlight(event: PointerEvent<HTMLElement>) {
  event.currentTarget.style.setProperty("--spot-x", "50%");
  event.currentTarget.style.setProperty("--spot-y", "0%");
}
