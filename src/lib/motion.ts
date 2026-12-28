/** Shared transitions for the desk. */
export const spring = {
  /** Press, toggle, segmented indicator, check pops, micro-interactions.
   * Settles in ~180ms: press feedback is read on contact, not watched. */
  snappy: { type: "spring", stiffness: 700, damping: 40, mass: 0.6 },
  /** Cards, layout shifts, sheets, intake steps, hover lifts, entrances:
   * the one arrival voice. Sheets and steps used to carry near-identical
   * springs of their own (360/380 stiffness); they ride this one now. */
  gentle: { type: "spring", stiffness: 320, damping: 30, mass: 0.8 },
} as const;
/** Mirror of --duration-* in globals.css (seconds here, ms there). The
 * values are the spec tiers mapped by speed: micro and short share
 * duration-fast (150ms), medium is duration-base (300ms) and long is
 * duration-slow (750ms), kept for orchestrated sequences. */
export const duration = {
  micro: 0.15,
  short: 0.15,
  medium: 0.3,
  long: 0.75,
  /** Exit tier: one step quicker than the entrance, so dismissal reads as final. */
  exit: 0.1,
} as const;
/** Icon swap (Fluid Functionalism): two glyphs share one grid cell and
 * crossfade with a short blur/scale handoff. The arriving glyph rides the
 * full 80ms tier; the leaving glyph leaves faster at 60ms. */
export const iconSwap = {
  shown: { opacity: 1, scale: 1, filter: "blur(0px)" },
  hidden: { opacity: 0, scale: 0.6, filter: "blur(4px)" },
  enter: { type: "tween", duration: 0.08, ease: [0.16, 1, 0.3, 1] },
  leave: { type: "tween", duration: 0.06, ease: [0.4, 0, 1, 1] },
} as const;
/** Mirror of the three canonical curves in globals.css. The old house,
 * strong-out and reveal curves were all strong ease-outs within a few
 * hundredths of `out`; entrances and reveals ride `out` now. `bounce`
 * keeps its overshoot for the one job that needs it: a figure changing
 * in place (plus the CSS alias that paints the same curve). */
export const ease = {
  /** Decisive deceleration: entrances, reveals, exits' arrivals. */
  out: [0.16, 1, 0.3, 1] as const,
  /** Smooth symmetric curve for moves and looping pulses. */
  inOut: [0.32, 0.72, 0, 1] as const,
  /** Strong symmetric curve for on-screen movement that travels a distance (deck glide). */
  inOutStrong: [0.77, 0, 0.175, 1] as const,
  /** Value-change overshoot: amount digits, checks. */
  bounce: [0.34, 1.36, 0.64, 1] as const,
} as const;
/** Weighted quintic for editorial arrivals: serif headline, hero prompt, card reveals. */
export const EASE_EDITORIAL = [0.22, 1, 0.36, 1] as const;
/** Zero-bounce tactile settle for onboarding steps, filter pills, toggles and card entrances. */
export const SPRING_TACTILE = { type: "spring", stiffness: 380, damping: 32, mass: 0.9 } as const;
/** The editorial stagger step: comparison deck cards and hero example chips. */
export const STAGGER_FAST = 0.055;
/** Subtle physical press for editorial surfaces (buttons, chips, category tiles). */
export const TAP_SCALE = 0.97;
/** The stepper press: small round controls read a deeper press than full-row tiles. */
export const stepperPress = { scale: 0.97 } as const;
/** Press feedback: one tactile scale for every pressable surface. */
export const press = { scale: 0.97 } as const;
/** Card press feedback: the same press, a touch lighter for large surfaces. */
export const cardPress = { scale: 0.97 } as const;
/** The one stagger step between items in a list or grid arrival. */
export const STAGGER_MS = 40;
/** Maximum items that get their own stagger step; the rest arrive together. */
export const STAGGER_MAX_ITEMS = 6;
/** Batch-arrival delay for item `index`, capped at STAGGER_MAX_ITEMS. */
export function staggerDelay(index: number): number {
  return (Math.min(Math.max(index || 0, 0), STAGGER_MAX_ITEMS) * STAGGER_MS) / 1000;
}
/** Back-compatible names for the two arrival jobs that used to step at
 * 60ms (cards dealt in) and 30ms (sheet chrome). Both ride the one rhythm
 * now; the names stay so call sites keep reading as their job, not their delay. */
export const dealDelay = staggerDelay;
export const chromeDelay = staggerDelay;
/** Batch-arrival delay on the editorial rhythm, capped like the house stagger. */
export function staggerFastDelay(index: number): number {
  return Math.min(Math.max(index || 0, 0), STAGGER_MAX_ITEMS) * STAGGER_FAST;
}
/** The comparison deck's arrival delay: 0ms, 55ms, 110ms across the first three cards,
 * then together — a fourth card never waits 165ms+ invisible (but still tappable). */
export function deckDelay(index: number): number {
  return Math.min(Math.max(index || 0, 0), 3) * STAGGER_FAST;
}
/** Show comparable amounts together, without moving their reading position. */
export function cardEntranceInitial(reduce: boolean | null) {
  return { opacity: reduce ? 1 : 0 } as const;
}
export function cardEntranceAnimate(_reduce: boolean | null) {
  return { opacity: 1 } as const;
}
export function cardEntranceTransition(_delay: number, reduce: boolean | null, withLayout = false) {
  return {
    duration: reduce ? 0 : duration.micro,
    ease: ease.out,
    ...(withLayout && !reduce ? { layout: spring.gentle } : {}),
  } as const;
}
/** Shared exit state for a comparison card leaving the desktop grid when the
 * provider filter (or a reorder) takes it out: a short fade and settle back
 * toward its entrance, never scale(0) and never the entrance stagger delay,
 * so every leaving card goes at once while survivors glide into the gap.
 * Reduced motion keeps the opacity fade only, with no movement. */
export function cardExit(reduce: boolean | null) {
  return reduce
    ? ({ opacity: 0, transition: { duration: duration.micro, ease: ease.out } } as const)
    : ({
        opacity: 0,
        y: 8,
        scale: 0.97,
        transition: { duration: duration.micro, ease: ease.out },
      } as const);
}
/**
 * Sheet dismissal thresholds, shared by every draggable surface.
 * Drag past the distance, or flick past the velocity.
 */
export const DISMISS_OFFSET_PX = 110;
export const DISMISS_VELOCITY_PX_S = 480;
/**
 * How far a gesture would coast if it kept decelerating, using Apple's
 * exponential projection (WWDC 2018) rather than v²/2a. Snap targets are
 * chosen from the projected endpoint, so a flick lands where it was going.
 */
export function projectMomentum(velocityPxS: number, deceleration = 0.998): number {
  return ((velocityPxS / 1000) * deceleration) / (1 - deceleration);
}
