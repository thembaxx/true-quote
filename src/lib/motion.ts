/**
 * Motion tokens. Every spring, duration and easing used by `motion/react`
 * comes from here so the whole app moves with one physical voice. This file
 * is the source of truth: the CSS tokens in src/app/globals.css mirror these
 * values exactly (see the Motion block there), so a curve or duration changed
 * here is changed in one place and then mirrored, never invented twice.
 *
 * Rules:
 * - Animate transform, opacity and clip-path only. Colour transitions on
 *   interactive states are the house exception (they repaint, not move);
 *   box-shadow and border-radius are never transitioned — a focus ring is a
 *   ring pseudo-element fading in on opacity, a radius is set, not animated.
 *   The second exception is a 2px filter blur that masks icon crossfades
 *   (Button loading swap, CodeBlock copy confirmation): blur bridges the
 *   gap between two glyphs so the swap reads as one morph, never decoration.
 * - One spring per element; a child never runs a second spring while its
 *   parent is moving.
 * - One stagger rhythm: 40ms per item, maximum six items, then the rest
 *   arrive together. The one scoped exception is the Figure digit roll,
 *   capped at 140ms so a scrubbed readout never lags the thumb.
 * - spring.bouncy is reserved for the receipt stamp and the verified seal.
 *
 * Editorial exception (components/motion/primitives.tsx): the Origin-style
 * entrance voice for the hero, the onboarding flow and the comparison deck
 * rides the EASE_EDITORIAL / SPRING_TACTILE / STAGGER_FAST tokens below
 * (weighted quintic, zero-bounce tactile spring, 55ms deck stagger). These
 * are additive: the house tokens above keep every in-place list, chart and
 * sheet exactly as calm as before, and the deck names its own delay helper
 * (`deckDelay`) so the two rhythms never blur into one another.
 *
 * Apple HIG alignment:
 * - Springs use natural damping ratios (0.6-0.9 mass) for Settling without
 *   overshoot on standard interactions, bouncy only for celebratory micro-interactions.
 * - Ease curves mirror UIKit's standard ease-out (0.16, 1, 0.3, 1) for decisive
 *   deceleration, and in-out (0.32, 0.72, 0, 1) for symmetric moves.
 * - Durations follow Apple's UI tier: micro (150ms), short (200ms), medium (300ms),
 *   long (500ms-750ms) for orchestrated sequences.
 * - projectMomentum uses Apple's exponential projection (WWDC 2018) for gesture coasting.
 */
export const spring = {
  /** Press, toggle, segmented indicator, check pops, micro-interactions.
   * Settles in ~180ms: press feedback is read on contact, not watched. */
  snappy: { type: "spring", stiffness: 700, damping: 40, mass: 0.6 },
  /** Cards, layout shifts, sheets, intake steps, hover lifts, entrances:
   * the one arrival voice. Sheets and steps used to carry near-identical
   * springs of their own (360/380 stiffness); they ride this one now. */
  gentle: { type: "spring", stiffness: 320, damping: 30, mass: 0.8 },
  /** Receipt stamp and verified seal only. */
  bouncy: { type: "spring", stiffness: 380, damping: 20, mass: 0.7 },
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
export const TAP_SCALE = 0.975;
/** The stepper press: small round controls read a deeper press than full-row tiles. */
export const stepperPress = { scale: 0.92 } as const;
/** Press feedback: one tactile scale for every pressable surface. */
export const press = { scale: 0.97 } as const;
/** Card press feedback: the same press, a touch lighter for large surfaces. */
export const cardPress = { scale: 0.98 } as const;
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
/** Shared entrance state for comparison cards arriving on the desk. */
export function cardEntranceInitial(reduce: boolean | null) {
  return reduce ? ({ opacity: 0 } as const) : ({ opacity: 0, y: 12, scale: 0.985 } as const);
}
/** Shared settled state for comparison cards. */
export function cardEntranceAnimate(reduce: boolean | null) {
  return reduce ? ({ opacity: 1 } as const) : ({ opacity: 1, y: 0, scale: 1 } as const);
}
/** Tactile spring + short editorial fade arrival aligned to each card's stagger beat. */
export function cardEntranceTransition(delay: number, reduce: boolean | null, withLayout = false) {
  if (reduce) {
    return { duration: duration.micro, ease: EASE_EDITORIAL } as const;
  }
  return {
    ...SPRING_TACTILE,
    delay,
    opacity: { duration: duration.short, ease: EASE_EDITORIAL, delay },
    ...(withLayout ? { layout: { ...spring.gentle } } : {}),
  };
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
        scale: 0.98,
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
