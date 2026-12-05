/**
 * Motion tokens. Every spring, duration and easing used by `motion/react`
 * comes from here, never inlined, so the whole app moves with one voice.
 *
 * Rules (design/redesign-plan.md §4.5):
 * - Animate transform, opacity and clip-path only.
 * - One spring per element; a child never runs a second spring while its
 *   parent is moving.
 * - Stagger 40ms per item, maximum six items, then the rest arrive together.
 * - spring.bouncy is reserved for the receipt stamp and the verified seal.
 */

export const spring = {
  /** Press, toggle, segmented indicator. */
  snappy: { type: "spring", stiffness: 520, damping: 38, mass: 0.6 },
  /** Sheet, layout change, pinned bar. */
  gentle: { type: "spring", stiffness: 300, damping: 30, mass: 0.8 },
  /** Receipt stamp and verified seal only. */
  bouncy: { type: "spring", stiffness: 380, damping: 22, mass: 0.7 },
} as const;

export const duration = {
  micro: 0.12,
  short: 0.2,
  medium: 0.32,
  long: 0.48,
} as const;

export const ease = {
  /** Entrances. */
  out: [0.16, 1, 0.3, 1] as const,
  /** Moves and exits. */
  inOut: [0.32, 0.72, 0, 1] as const,
};

/** Press feedback: a squash that reads as pressure, not a toy. */
export const press = { scale: 0.97 } as const;

/** Stagger step between items in a list or grid arrival. */
export const STAGGER_MS = 40;

/** Maximum items that get their own stagger step; the rest arrive together. */
export const STAGGER_MAX_ITEMS = 6;

/**
 * Sheet dismissal thresholds, shared by every draggable surface.
 * Drag past the distance, or flick past the velocity.
 */
export const DISMISS_OFFSET_PX = 120;
export const DISMISS_VELOCITY_PX_S = 500;
