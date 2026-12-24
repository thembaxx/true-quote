"use client";

/**
 * Calm, tactile motion primitives for QuoteDesk, translated from Origin
 * Financial's native iOS spring physics into web-native `motion/react`
 * tokens. Every token lives in `src/lib/motion.ts` (re-exported here so
 * call sites import one module); this file owns only the choreography.
 *
 * Feel rules, enforced by construction:
 * - Weighted, never bouncy: `EASE_EDITORIAL` (quintic-out) for tweens and
 *   `SPRING_TACTILE` (380/32/0.9, zero overshoot) for settles. Everything
 *   reads as heavy paper or frosted glass coming to rest.
 * - GPU-only properties: `x`, `y`, `scale` and `opacity` are the only
 *   animated values anywhere below. Sizes are never animated.
 * - Reduced motion: the app root wraps everything in
 *   `<MotionConfig reducedMotion="user">` (src/app/page.tsx), and each
 *   primitive also reads `useReducedMotionConfig` itself so spatial
 *   movement collapses to a short opacity fade even standalone.
 */

import {
  Fragment,
  forwardRef,
  useEffect,
  useMemo,
  useSyncExternalStore,
  useRef,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useReducedMotionConfig,
  useScroll,
  useTransform,
  type HTMLMotionProps,
  type MotionValue,
  type Variants,
} from "motion/react";
import { EASE_EDITORIAL, SPRING_TACTILE, STAGGER_FAST, duration } from "@/lib/motion";
import { useReducedMotionFromSettings } from "@/lib/settings";

export {
  EASE_EDITORIAL,
  SPRING_TACTILE,
  STAGGER_FAST,
  TAP_SCALE,
  stepperPress,
} from "@/lib/motion";

/** The one editorial tween length for hero and catch arrivals — the same
 * 200ms the house springs settle in, not a bespoke 480ms voice. */
export const EDITORIAL_DURATION = duration.short;

/**
 * Honour both `<MotionConfig reducedMotion="always">` (app lite mode and
 * MotionConfig tests) and OS/mocked `matchMedia('(prefers-reduced-motion)')`
 * when components are rendered standalone outside `<MotionConfig>`.
 */
const subscribeHydration = () => () => {};
// Motion reads matchMedia on the client. Match the server for the hydration
// render, then honour the device setting on every subsequent render.
export function useAppReducedMotion(): boolean {
  const fromConfig = useReducedMotionConfig();
  const fromMedia = useReducedMotion();
  const fromSettings = useReducedMotionFromSettings();
  // Memoise so the snapshot handed to useSyncExternalStore is referentially
  // stable when its inputs are; an inline arrow returning a derived boolean
  // still works, but a new object from any source would loop the render.
  const snapshot = useMemo(
    () => Boolean(fromConfig || fromMedia || fromSettings),
    [fromConfig, fromMedia, fromSettings],
  );
  return useSyncExternalStore(
    subscribeHydration,
    () => snapshot,
    () => false,
  );
}

/* ------------------------------------------------------------------ *
 * EditorialReveal: fade + 10px drift for hero type and trust lines.
 * ------------------------------------------------------------------ */

export interface EditorialRevealProps extends Omit<
  HTMLMotionProps<"div">,
  "initial" | "animate" | "transition"
> {
  /** Seconds before the reveal starts. Hero beats use 0, 0.06, 0.12. */
  delay?: number;
  /** Tween length in seconds. Defaults to the editorial 0.45s. */
  duration?: number;
  children?: ReactNode;
}

export const EditorialReveal = forwardRef<HTMLDivElement, EditorialRevealProps>(
  function EditorialReveal(
    { delay = 0, duration: tween = EDITORIAL_DURATION, children, ...props },
    ref,
  ) {
    const reduce = useAppReducedMotion();
    return (
      <motion.div
        ref={ref}
        data-motion="editorial-reveal"
        initial={{ opacity: 0, y: reduce ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: reduce ? duration.micro : tween,
          ease: EASE_EDITORIAL,
          delay: reduce || tween === 0 ? 0 : delay,
        }}
        {...props}
      >
        {children}
      </motion.div>
    );
  },
);

/* ------------------------------------------------------------------ *
 * StaggerDeck / StaggerCard: 55ms sequential arrivals.
 * ------------------------------------------------------------------ */

export const staggerCardVariants: Variants = {
  hidden: { opacity: 0, y: 12, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { ...SPRING_TACTILE },
  },
};

const staggerCardReducedVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: duration.micro, ease: EASE_EDITORIAL } },
};

export interface StaggerDeckProps extends Omit<
  HTMLMotionProps<"div">,
  "initial" | "animate" | "transition" | "variants"
> {
  /** Seconds between successive cards. Defaults to `STAGGER_FAST` (55ms). */
  stagger?: number;
  /** Seconds before the first card starts. */
  delayChildren?: number;
  children?: ReactNode;
}

export const StaggerDeck = forwardRef<HTMLDivElement, StaggerDeckProps>(function StaggerDeck(
  { stagger = STAGGER_FAST, delayChildren = 0, children, ...props },
  ref,
) {
  const reduce = useAppReducedMotion();
  return (
    <motion.div
      ref={ref}
      data-motion="stagger-deck"
      initial="hidden"
      animate="show"
      variants={{
        hidden: {},
        show: {
          transition: reduce ? { staggerChildren: 0 } : { staggerChildren: stagger, delayChildren },
        },
      }}
      {...props}
    >
      {children}
    </motion.div>
  );
});

export interface StaggerCardProps extends Omit<
  HTMLMotionProps<"div">,
  "initial" | "animate" | "transition" | "variants"
> {
  children?: ReactNode;
}

/**
 * One card in a `StaggerDeck`. Variants only: the deck owns the clock, so a
 * card never springs twice while its parent is still dealing it in.
 */
export const StaggerCard = forwardRef<HTMLDivElement, StaggerCardProps>(function StaggerCard(
  { children, ...props },
  ref,
) {
  const reduce = useAppReducedMotion();
  return (
    <motion.div
      ref={ref}
      data-motion="stagger-card"
      variants={reduce ? staggerCardReducedVariants : staggerCardVariants}
      {...props}
    >
      {children}
    </motion.div>
  );
});

/* ------------------------------------------------------------------ *
 * StepTransition: directional onboarding steps.
 * ------------------------------------------------------------------ */

export const stepTransitionVariants: Variants = {
  enter: (direction: number) => ({ opacity: 0, x: 14 * direction }),
  center: { opacity: 1, x: 0 },
  exit: (direction: number) => ({ opacity: 0, x: -14 * direction }),
};

const stepTransitionReducedVariants: Variants = {
  enter: { opacity: 0, x: 0 },
  center: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 0 },
};

export interface StepTransitionProps {
  /** The current step identity; the entering slide is keyed by it. */
  step: number | string;
  /** Keyboard-driven step changes land instantly instead of sliding. */
  instant?: boolean;
  /**
   * 1 to advance, -1 to go back. Optional: derived from the previous step
   * when omitted, so `<StepTransition step={step}>` alone is enough.
   */
  direction?: number;
  className?: string;
  /** Fires with the entering variant label once the new step settles. */
  onEntered?: (definition: unknown) => void;
  children?: ReactNode;
}

export function StepTransition({
  step,
  direction,
  instant = false,
  className,
  onEntered,
  children,
}: StepTransitionProps) {
  const reduce = useAppReducedMotion();
  const previousStep = useRef<number | string>(step);
  const numericStep = typeof step === "number" ? step : Number(step);
  // Reading the previous step during render is the direction derivation
  // itself; the ref is only ever written in the effect below.
  /* oxlint-disable react/refs -- previous-step read, written in an effect */
  // react-doctor-disable-next-line react-hooks-js/refs -- previous-step read, written in an effect
  const numericPrevious = Number(previousStep.current);
  /* oxlint-enable react/refs */
  const resolvedDirection =
    direction ??
    (Number.isFinite(numericStep - numericPrevious) && numericStep < numericPrevious ? -1 : 1);

  useEffect(() => {
    previousStep.current = step;
  }, [step]);

  return (
    // popLayout, not wait: the outgoing step pops out of flow and slides
    // away while the incoming one enters over the same 200ms, so a step
    // change reads as one directional move instead of fade-out, an empty
    // beat, then fade-in (400ms of which the middle 200ms showed nothing).
    // The entering step owns the layout height from the first frame; the
    // scroll region above the pinned footer absorbs the change.
    <AnimatePresence mode="popLayout" initial={false} custom={resolvedDirection}>
      <motion.div
        key={String(step)}
        data-motion="step-transition"
        data-step={step}
        custom={resolvedDirection}
        variants={reduce ? stepTransitionReducedVariants : stepTransitionVariants}
        initial="enter"
        animate="center"
        exit="exit"
        transition={{
          duration: instant ? 0 : reduce ? duration.micro : duration.short,
          ease: EASE_EDITORIAL,
        }}
        onAnimationComplete={(definition) => {
          if (definition === "center") onEntered?.(definition);
        }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ *
 * MobileDeckCard: scroll-linked depth for the phone snap deck.
 * ------------------------------------------------------------------ */

export interface MobileDeckCardProps extends Omit<
  HTMLMotionProps<"div">,
  "initial" | "animate" | "transition" | "variants"
> {
  /**
   * The horizontal snap-scroll container this card lives in. Its `scrollX`
   * drives the depth transform; without one, page scroll is tracked.
   */
  containerRef?: RefObject<HTMLElement | null>;
  /** Alias for `containerRef` (the name snap-scroll call sites reach for). */
  scrollRef?: RefObject<HTMLElement | null>;
  /** Alias for `containerRef`. */
  container?: RefObject<HTMLElement | null>;
  /**
   * An explicit scroll value to track instead of the container's. Passing a
   * `motionValue` makes the mapping deterministic for tests and pagers.
   */
  scrollX?: MotionValue<number>;
  /** Card position in the deck, used with `step` to locate the card centre. */
  index?: number;
  /** Pixels per card slot (card width plus gap). */
  step?: number;
  /** Centre of this card in scroll-content coordinates, in pixels. */
  cardCenter?: number;
  /** Visible width of the scroll container in pixels. */
  viewportWidth?: number;
  /**
   * When false the card stays settled at full scale (desktop grid, non-deck
   * blocks, reduced motion). Defaults to true.
   */
  enabled?: boolean;
  /** Render hidden from `md` up: a phone-only deck. Defaults to false. */
  mobileOnly?: boolean;
  children?: ReactNode;
}

export const MobileDeckCard = forwardRef<HTMLDivElement, MobileDeckCardProps>(
  function MobileDeckCard(
    {
      containerRef,
      scrollRef,
      container,
      scrollX: scrollXProp,
      index,
      step,
      cardCenter,
      viewportWidth,
      enabled = true,
      mobileOnly = false,
      className = "",
      style,
      children,
      ...props
    },
    forwardedRef,
  ) {
    const reduce = useAppReducedMotion();
    const containerObject = containerRef ?? scrollRef ?? container;
    const { scrollX: containerScrollX } = useScroll(
      containerObject ? { container: containerObject } : {},
    );
    const source = scrollXProp ?? containerScrollX;
    const cardRef = useRef<HTMLDivElement | null>(null);

    const setRefs = (node: HTMLDivElement | null) => {
      cardRef.current = node;
      if (typeof forwardedRef === "function") forwardedRef(node);
      else if (forwardedRef) forwardedRef.current = node;
    };

    // Container metrics cached at measure time, so the per-tick depth
    // callback reads no layout in the common (scrollable) case. A
    // ResizeObserver keeps the cache fresh across resizes; when the cache
    // says "not scrollable" the callback re-measures once per tick (one
    // cheap container read, layout clean) so streamed-in cards can enable
    // depth when they arrive.
    const metricsRef = useRef<{ viewport: number; slot: number; scrollable: boolean } | null>(null);
    const measureMetrics = () => {
      const containerEl = containerObject?.current;
      if (!containerEl) return;
      const viewport = viewportWidth ?? containerEl.clientWidth;
      metricsRef.current = {
        viewport,
        slot: step ?? (viewport > 0 ? viewport * 0.86 + 16 : 0),
        scrollable: containerEl.scrollWidth > containerEl.clientWidth + 4,
      };
    };
    useEffect(() => {
      if (!containerObject?.current) return;
      measureMetrics();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(measureMetrics);
      observer.observe(containerObject.current);
      return () => observer.disconnect();
      // measureMetrics reads refs/props only; container identity drives it.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [containerObject, step, viewportWidth]);

    const depth = useTransform(source, (scrollLeft: number) => {
      if (reduce || !enabled) return 0;
      const containerEl = containerObject?.current ?? null;
      // The wide grid never scrolls sideways, so its cards stay settled.
      // An explicit scroll value is the caller opting into the mapping, so
      // it applies even where the container reports no overflow (tests).
      if (!scrollXProp && containerEl) {
        if (!metricsRef.current?.scrollable) {
          measureMetrics();
          if (!metricsRef.current?.scrollable) return 0;
        }
      }
      const viewport =
        viewportWidth ??
        metricsRef.current?.viewport ??
        containerEl?.clientWidth ??
        cardRef.current?.clientWidth ??
        0;
      const slot = step ?? metricsRef.current?.slot ?? (viewport > 0 ? viewport * 0.86 + 16 : 0);
      // The phone rail snaps at the leading edge. At the last card the
      // browser clamps that position to the end of the scroll range.
      // A centred mapping leaves the selected card fractionally scaled,
      // which blurs small figures even after the scroll has settled.
      if (index !== undefined && cardCenter === undefined && containerEl && slot > 0) {
        const target = Math.min(index * slot, Math.max(0, containerEl.scrollWidth - viewport));
        const offset = Math.abs(scrollLeft - target);
        return offset < 1 ? 0 : Math.min(1, offset / slot);
      }
      let centre = cardCenter;
      if (centre === undefined && index !== undefined && slot > 0) {
        centre = index * slot + slot / 2;
      }
      if (centre === undefined) {
        const cardEl = cardRef.current;
        if (cardEl && containerEl) {
          const cardRect = cardEl.getBoundingClientRect();
          const containerRect = containerEl.getBoundingClientRect();
          centre = scrollLeft + (cardRect.left - containerRect.left) + cardRect.width / 2;
        } else if (cardEl) {
          centre = cardEl.offsetLeft + cardEl.offsetWidth / 2;
        }
      }
      if (centre === undefined || slot <= 0 || viewport <= 0) return 0;
      const distance = Math.abs(scrollLeft + viewport / 2 - centre);
      return Math.min(1, distance / slot);
    });

    const scale = useTransform(depth, (value) => 1 - 0.02 * value);
    const opacity = useTransform(depth, (value) => 1 - 0.1 * value);
    const settled = reduce || !enabled;

    return (
      <motion.div
        ref={setRefs}
        data-motion="mobile-deck-card"
        data-mobile-deck-card=""
        {...props}
        style={{
          ...style,
          transformOrigin: "center 35%",
          ...(settled ? {} : { scale, opacity }),
        }}
        className={`${mobileOnly ? "md:hidden " : ""}${className}`}
      >
        {children}
      </motion.div>
    );
  },
);

/* ------------------------------------------------------------------ *
 * CatchPulseBadge: one-time settle on the catch callout.
 * ------------------------------------------------------------------ */

export interface CatchPulseBadgeProps extends Omit<
  HTMLMotionProps<"div">,
  "initial" | "animate" | "transition"
> {
  /**
   * Identity of the result the badge belongs to. Changing it remounts the
   * pulse, so new comparison results settle once and never loop.
   */
  pulseKey?: string | number;
  /** Seconds before the settle starts (usually the card's own beat). */
  delay?: number;
  children?: ReactNode;
}

export const CatchPulseBadge = forwardRef<HTMLDivElement, CatchPulseBadgeProps>(
  function CatchPulseBadge({ pulseKey, delay = 0, children, ...props }, ref) {
    const reduce = useAppReducedMotion();
    return (
      <motion.div
        key={pulseKey}
        ref={ref}
        data-motion="catch-pulse-badge"
        data-catch-pulse=""
        initial={{ opacity: reduce ? 0 : 0.7, scale: reduce ? 1 : 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{
          duration: reduce ? duration.micro : duration.short,
          ease: EASE_EDITORIAL,
          delay: reduce ? 0 : delay,
        }}
        {...props}
      >
        {children}
      </motion.div>
    );
  },
);

/* ------------------------------------------------------------------ *
 * EditorialWords: per-word blur + drift entrance (Motion Primitives).
 * Spaces stay normal text nodes so screen readers and role-name queries
 * read the exact phrase cleanly.
 * ------------------------------------------------------------------ */

export interface EditorialWordsProps {
  text: string;
  className?: string;
  stagger?: number;
  delay?: number;
}

export function EditorialWords({
  text,
  className = "",
  stagger = 0.045,
  delay = 0,
}: EditorialWordsProps) {
  const reduce = useAppReducedMotion();
  const words = text.split(" ");
  return (
    <span data-motion="editorial-words" className={className}>
      {words.map((word, index) => (
        <Fragment key={`${index}-${word}`}>
          {index > 0 ? " " : null}
          <motion.span
            className="inline-block"
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8, filter: "blur(4px)" }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{
              duration: reduce ? duration.micro : 0.28,
              ease: EASE_EDITORIAL,
              delay: reduce ? 0 : delay + Math.min(index, 6) * stagger,
            }}
          >
            {word}
          </motion.span>
        </Fragment>
      ))}
    </span>
  );
}

/* ------------------------------------------------------------------ *
 * AnimatedList / AnimatedListItem: crisp 40ms vertical list cadence.
 * ------------------------------------------------------------------ */

export const animatedListVariants: Variants = {
  hidden: {},
  show: (stagger: number = 0.04) => ({
    transition: { staggerChildren: stagger },
  }),
};

export const animatedListItemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: duration.short, ease: EASE_EDITORIAL },
  },
};

const animatedListItemReducedVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { duration: duration.micro, ease: EASE_EDITORIAL },
  },
};

export interface AnimatedListProps extends Omit<
  HTMLMotionProps<"div">,
  "initial" | "animate" | "variants" | "custom"
> {
  stagger?: number;
  children?: ReactNode;
}

export const AnimatedList = forwardRef<HTMLDivElement, AnimatedListProps>(function AnimatedList(
  { stagger = 0.04, children, ...props },
  ref,
) {
  const reduce = useAppReducedMotion();
  return (
    <motion.div
      ref={ref}
      data-motion="animated-list"
      initial="hidden"
      animate="show"
      custom={reduce ? 0 : stagger}
      variants={animatedListVariants}
      {...props}
    >
      {children}
    </motion.div>
  );
});

export const AnimatedListItem = forwardRef<
  HTMLDivElement,
  Omit<HTMLMotionProps<"div">, "variants">
>(function AnimatedListItem({ children, ...props }, ref) {
  const reduce = useAppReducedMotion();
  return (
    <motion.div
      ref={ref}
      data-motion="animated-list-item"
      variants={reduce ? animatedListItemReducedVariants : animatedListItemVariants}
      {...props}
    >
      {children}
    </motion.div>
  );
});

/* ------------------------------------------------------------------ *
 * PointerSheen: fine-pointer hairline highlight (Cult UI / Aceternity).
 * Sets `--mx` and `--my` directly on the target style on pointermove —
 * zero React state updates, zero layout reads on touch/reduced motion.
 * ------------------------------------------------------------------ */

export function usePointerSheen(disabled = false) {
  const reduce = useAppReducedMotion();
  const inactive = disabled || Boolean(reduce);
  const canHoverRef = useRef<boolean | null>(null);

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (inactive || event.pointerType !== "mouse") return;
    if (canHoverRef.current === null) {
      try {
        canHoverRef.current = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
      } catch {
        canHoverRef.current = false;
      }
    }
    if (!canHoverRef.current) return;
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${Math.round(event.clientX - rect.left)}px`);
    el.style.setProperty("--my", `${Math.round(event.clientY - rect.top)}px`);
  };

  return inactive ? {} : { onPointerMove };
}

export function PointerSheen({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      data-pointer-sheen=""
      className={`pointer-sheen pointer-events-none absolute inset-0 rounded-[inherit] ${className}`}
    />
  );
}
