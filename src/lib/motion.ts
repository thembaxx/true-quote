/**
 * Motion tokens. Every spring, duration and easing used by `motion/react`
 * comes from here so the whole app moves with one physical voice.
 *
 * Rules:
 * - Animate transform, opacity and clip-path only.
 * - One spring per element; a child never runs a second spring while its
 *   parent is moving.
 * - Stagger 40ms per item, maximum six items, then the rest arrive together.
 * - spring.bouncy is reserved for the receipt stamp and the verified seal.
 */

export const spring = {
  /** Press, toggle, segmented indicator, micro-interactions. Settles in
   * ~180ms: press feedback is read on contact, not watched to completion. */
  snappy: { type: "spring", stiffness: 700, damping: 40, mass: 0.6 },
  /** Cards, layout shifts, pinned bar, crossfades. */
  gentle: { type: "spring", stiffness: 320, damping: 30, mass: 0.8 },
  /** Modal sheets & drawers — authoritative Apple-style detent. */
  sheet: { type: "spring", stiffness: 360, damping: 34, mass: 0.85 },
  /** Directional intake steps & sliding panels. */
  step: { type: "spring", stiffness: 380, damping: 34, mass: 0.75 },
  /** Subtle tactile card hover lift. */
  tactile: { type: "spring", stiffness: 440, damping: 32, mass: 0.65 },
  /** Receipt stamp and verified seal only. */
  bouncy: { type: "spring", stiffness: 380, damping: 20, mass: 0.7 },
  /** A figure changing in place: settles fast, never overshoots the number. */
  figure: { type: "spring", stiffness: 400, damping: 34, mass: 0.6 },
} as const;

export const duration = {
  micro: 0.12,
  quick: 0.15,
  short: 0.2,
  medium: 0.32,
  long: 0.48,
} as const;

export const ease = {
  /** Decisive Apple-style deceleration curve. */
  out: [0.16, 1, 0.3, 1] as const,
  /** Smooth symmetric curve for moves and exits. */
  inOut: [0.32, 0.72, 0, 1] as const,
  /** Link house curve for screen moves (docs/research/link-by-stripe/05). */
  house: [0.2, 1, 0.25, 1] as const,
  /** Link value-change bounce (amount digits, checks). */
  bounce: [0.34, 1.36, 0.64, 1] as const,
  /** Link manifesto word-reveal curve (docs/research/link-by-stripe/05). */
  reveal: [0.19, 0.1, 0.22, 1] as const,
} as const;

/** Press feedback: one tactile scale for every pressable surface. */
export const press = { scale: 0.97 } as const;

/** Card press feedback: the same press, a touch lighter for large surfaces. */
export const cardPress = { scale: 0.98 } as const;

/** Stagger step between items in a list or grid arrival. */
export const STAGGER_MS = 40;

/** Maximum items that get their own stagger step; the rest arrive together. */
export const STAGGER_MAX_ITEMS = 6;

/** Squint deal-in step (plans/016): cards dealt as a batch, 60ms per index. */
export const DEAL_STAGGER_S = 0.06;

/** Chrome step (plans/016): header and sheet children settle 30ms apart. */
export const CHROME_STAGGER_S = 0.03;

/** Batch-arrival delay for item `index`, capped at STAGGER_MAX_ITEMS. */
export function dealDelay(index: number): number {
  return Math.min(Math.max(index || 0, 0), STAGGER_MAX_ITEMS) * DEAL_STAGGER_S;
}

/** Small-chrome delay for item `index` (30ms steps, no cap needed). */
export function chromeDelay(index: number): number {
  return Math.max(index || 0, 0) * CHROME_STAGGER_S;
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
