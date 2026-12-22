"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Bank,
  Car,
  CreditCard,
  Heartbeat,
  Lock,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import {
  EditorialReveal,
  StaggerDeck,
  StaggerCard,
  StepTransition,
  useAppReducedMotion,
} from "@/components/motion/primitives";
import { duration, EASE_EDITORIAL, STAGGER_FAST } from "@/lib/motion";
export interface CircleIntroTopic {
  id: string;
  label: string;
  detail: string;
  icon: React.ElementType;
}
export interface CircleIntroProps {
  /** Feature topics shown in the 3D carousel. Defaults to QuoteDesk categories. */
  topics?: CircleIntroTopic[];
  /** Fires when the person completes or skips the intro. */
  onComplete?: () => void;
  className?: string;
}
const DEFAULT_TOPICS: CircleIntroTopic[] = [
  { id: "medical", label: "Medical aid", detail: "Compare plans for your family", icon: Heartbeat },
  { id: "car", label: "Car cover", detail: "Cover that fits your drive", icon: Car },
  { id: "insurance", label: "Insurance", detail: "Check your cover quote", icon: Lock },
  { id: "card", label: "Credit card", detail: "Payoff or limit check", icon: CreditCard },
  { id: "loan", label: "Personal loan", detail: "Borrow within your means", icon: Bank },
];
/** Card face width and the slot (card + gap) it travels between. */
const CARD_WIDTH_PX = 220;
const CARD_SLOT_PX = 260;
/** Drag must travel this fraction of a slot to commit. */
const COMMIT_RATIO = 0.4;
/** Flick velocity (px/s) that commits even a short drag. */
const COMMIT_VELOCITY_PX_S = 250;

/**
 * Circle Intro Feature Animation (original, adapted to QuoteDesk).
 *
 * Behaviour, transcribed from `guides/shots/2093/DESIGN.md` (Circle app,
 * shot 2093 "Circle Intro Feature Animation"):
 * - Phase 1: vertical chat feedback cards scroll and shift in, then
 * - Phase 2: a radial expansion mask reveals a
 * - Phase 3: horizontal dynamic 3D carousel of topic icons gliding along a
 *   curved axis with smooth depth and perspective scale.
 *
 * The selected item stays centered as the list settles; next/previous
 * controls are always offered; a short drag cancels (springs back) while a
 * fast flick commits; the primary action (Continue / Get started / Skip) is
 * reachable independent of the decorative motion; an interrupted entrance
 * preserves the current step.
 */
export function CircleIntro({ topics = DEFAULT_TOPICS, onComplete, className }: CircleIntroProps) {
  const reduce = useAppReducedMotion();
  const [phase, setPhase] = useState<"intro" | "transition" | "carousel" | "done">("intro");
  const [activeIndex, setActiveIndex] = useState(0);
  const isDragging = useRef(false);
  const dragStartX = useRef(0);
  const positionHistory = useRef<{ x: number; t: number }[]>([]);
  const lastIndex = topics.length - 1;
  const isLast = activeIndex === lastIndex;
  const topic = topics[activeIndex];
  /* ---------------------------------------------------------------- *
   * Carousel drag (pointer + touch)                                    *
   * ---------------------------------------------------------------- */
  const dragOffset = useMotionValue(0);
  const recordPosition = useCallback((x: number) => {
    const now = performance.now();
    positionHistory.current = [
      ...positionHistory.current.filter((p) => now - p.t < 120),
      { x, t: now },
    ];
  }, []);
  const velocityPxS = useCallback((): number => {
    const now = performance.now();
    const recent = positionHistory.current.filter((p) => now - p.t < 100);
    if (recent.length < 2) return 0;
    const first = recent[0];
    const last = recent[recent.length - 1];
    const dt = (last.t - first.t) / 1000;
    return dt > 0 ? (last.x - first.x) / dt : 0;
  }, []);
  const commitDirection = useCallback(
    (direction: 1 | -1) => {
      if (direction === 1 && !isLast) {
        setActiveIndex((i) => Math.min(i + 1, lastIndex));
      } else if (direction === -1 && activeIndex > 0) {
        setActiveIndex((i) => Math.max(i - 1, 0));
      }
      dragOffset.set(0);
    },
    [activeIndex, isLast, lastIndex, dragOffset],
  );
  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      isDragging.current = true;
      dragStartX.current = e.clientX;
      dragOffset.set(0);
      positionHistory.current = [{ x: e.clientX, t: performance.now() }];
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [dragOffset],
  );
  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging.current) return;
      const dx = e.clientX - dragStartX.current;
      recordPosition(e.clientX);
      // Finger follows the content; dragging left reveals the next topic.
      dragOffset.set(dx);
    },
    [dragOffset, recordPosition],
  );
  const finishDrag = useCallback(
    (clientX: number) => {
      if (!isDragging.current) return;
      isDragging.current = false;
      const offset = clientX - dragStartX.current;
      const velocity = velocityPxS();
      const commitThreshold = CARD_SLOT_PX * COMMIT_RATIO;
      const shouldCommit =
        Math.abs(offset) > commitThreshold || Math.abs(velocity) > COMMIT_VELOCITY_PX_S;
      if (shouldCommit) {
        commitDirection(offset > 0 ? -1 : 1); // drag right → prev, drag left → next
      } else {
        dragOffset.set(0); // short drag springs back (cancel)
      }
      positionHistory.current = [];
    },
    [commitDirection, dragOffset, velocityPxS],
  );
  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      finishDrag(e.clientX);
    },
    [finishDrag],
  );
  const onPointerCancel = useCallback(() => {
    isDragging.current = false;
    dragOffset.set(0);
    positionHistory.current = [];
  }, [dragOffset]);
  useEffect(() => {
    const onUp = (e: PointerEvent) => {
      // A drag that leaves the carousel still resolves.
      finishDrag(e.clientX);
    };
    window.addEventListener("pointerup", onUp);
    return () => window.removeEventListener("pointerup", onUp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* ---------------------------------------------------------------- *
   * Keyboard                                                           *
   * ---------------------------------------------------------------- */
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        if (!isLast) setActiveIndex((i) => Math.min(i + 1, lastIndex));
        dragOffset.set(0);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        if (activeIndex > 0) setActiveIndex((i) => Math.max(i - 1, 0));
        dragOffset.set(0);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (isLast) {
          onComplete?.();
          setPhase("done");
        } else {
          onComplete?.();
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        onComplete?.();
        setPhase("done");
      }
    },
    [activeIndex, isLast, lastIndex, onComplete, dragOffset],
  );

  /* ---------------------------------------------------------------- *
   * Phases                                                             *
   * ---------------------------------------------------------------- */
  const enterCarousel = useCallback(() => {
    setPhase("transition");
    // Let the radial mask finish expanding before revealing the carousel.
    setTimeout(() => setPhase("carousel"), reduce ? 50 : 200);
  }, [reduce]);

  const finishIntro = useCallback(() => {
    onComplete?.();
    setPhase("done");
  }, [onComplete]);

  /* ---------------------------------------------------------------- *
   * Per-card transform (curved 3D axis)                                *
   * ---------------------------------------------------------------- */
  const cardStyle = useCallback(
    (index: number): React.CSSProperties => {
      const effectiveIndex = index - activeIndex - (reduce ? 0 : dragOffset.get() / CARD_SLOT_PX);
      const abs = Math.abs(effectiveIndex);
      const sign = Math.sign(effectiveIndex) || 1;

      if (reduce) {
        // Reduced motion: no travel, no rotation — crossfade at centre.
        return {
          transform: `translateX(${-CARD_WIDTH_PX / 2}px) scale(1)`,
          opacity: index === activeIndex ? 1 : 0.4,
          zIndex: index === activeIndex ? topics.length : 1,
          pointerEvents: index === activeIndex ? "auto" : "none",
        };
      }

      const scale = Math.max(0.62, 1 - 0.14 * abs);
      const opacity = Math.max(0.4, 1 - 0.3 * abs);
      // Curved axis: cards rotate away from centre for a cylinder feel.
      const rotateY = -sign * Math.min(50, 20 * abs);
      const x = effectiveIndex * CARD_SLOT_PX - CARD_WIDTH_PX / 2;

      return {
        transform: `translateX(${x}px) rotateY(${rotateY}deg) scale(${scale})`,
        opacity,
        zIndex: topics.length - abs,
        pointerEvents: abs > 2 ? "none" : "auto",
      };
    },
    [activeIndex, reduce, dragOffset, topics.length],
  );

  return (
    <section
      data-section="circle-intro"
      className={cn("relative flex flex-col min-h-[560px]", className)}
      aria-label="Feature introduction"
      onKeyDown={onKeyDown}
    >
      {/* ============================================================ *
       * Phase 1: Intro — vertical chat feedback cards scroll/shift    *
       * ============================================================ */}
      {phase === "intro" && (
        <div className="flex flex-col items-center justify-center pt-20 pb-12 gap-6">
          <EditorialReveal delay={0} className="text-center max-w-xl px-6">
            <h2 className="text-3xl font-display font-bold tracking-tight">
              Compare your cover, side by side.
            </h2>
            <p className="mt-4 text-callout">
              Pick a feature, see the catch first, then the price.
            </p>
          </EditorialReveal>

          <StaggerDeck
            stagger={STAGGER_FAST}
            delayChildren={0.08}
            className="flex flex-col items-center gap-4 max-w-md w-full px-6"
          >
            {[0, 1, 2].map((i) => (
              <StaggerCard
                key={i}
                className="w-full max-w-sm rounded-card border border-line bg-shell p-6 text-center"
              >
                <div className="flex items-center justify-center gap-3 mb-2">
                  <div className="size-8 rounded-full bg-inset flex items-center justify-center">
                    <Icon
                      icon={Heartbeat}
                      size="sm"
                      weight="fill"
                      className="text-verify"
                      aria-hidden
                    />
                  </div>
                  <span className="text-callout font-medium">Verified figure</span>
                </div>
                <p className="text-footnote text-ink-muted">
                  &quot;The catch came first — no surprises.&quot;
                </p>
              </StaggerCard>
            ))}
          </StaggerDeck>

          {/* Primary actions: always reachable, never blocked by decoration. */}
          <div className="mt-10 flex flex-col sm:flex-row gap-3 w-full max-w-xs px-6 items-center">
            <Button
              variant="ghost"
              onClick={enterCarousel}
              size="sm"
              className="flex-1 sm:flex-none"
            >
              See features
            </Button>
            <Button variant="outline" onClick={finishIntro} size="sm">
              Skip
            </Button>
          </div>
        </div>
      )}

      {/* ============================================================ *
       * Phase 2: radial expansion mask reveals the 3D carousel        *
       * ============================================================ */}
      <AnimatePresence mode="wait" key={`mask-${phase}`}>
        {phase === "transition" && (
          <motion.div
            key="radial-mask"
            initial={{ scale: 0, opacity: 1 }}
            animate={{ scale: 4.4, opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: duration.micro } }}
            transition={{
              duration: reduce ? duration.micro : 0.7,
              ease: EASE_EDITORIAL,
            }}
            className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none"
            style={{
              width: "560px",
              height: "560px",
              borderRadius: "50%",
              background: "rgb(255 255 255 / 0.6)",
            }}
          />
        )}
      </AnimatePresence>

      {/* ============================================================ *
       * Phase 3: Carousel — horizontal dynamic 3D topic carousel      *
       * ============================================================ */}
      {phase === "carousel" && (
        <StepTransition
          step={activeIndex}
          direction={0}
          className="relative flex flex-col items-center justify-center pt-20 pb-16 gap-6 min-h-[500px]"
        >
          <EditorialReveal delay={reduce ? 0 : 0.1} className="text-center px-6">
            <h2 className="text-3xl font-display font-bold tracking-tight">{topic.label}</h2>
            <p className="mt-2 text-callout">{topic.detail}</p>
          </EditorialReveal>

          <div
            data-surface="carousel"
            className="relative w-full max-w-2xl h-72 md:h-96 flex items-center justify-center"
            role="region"
            aria-label="Feature carousel"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
            style={{ touchAction: "none" }}
          >
            {topics.map((item, index) => {
              const style = cardStyle(index);
              const isActive = index === activeIndex;
              return (
                <motion.div
                  key={item.id}
                  data-feature={item.id}
                  style={{
                    left: "50%",
                    position: "absolute",
                    top: "50%",
                    transform: `translate(-50%, -50%) ${style.transform}`,
                  }}
                  className="flex flex-col items-center justify-center pointer-events-auto"
                  role="button"
                  tabIndex={isActive ? 0 : -1}
                  aria-label={`Feature: ${item.label}`}
                  aria-pressed={isActive}
                  onClick={() => {
                    if (!isDragging.current && index !== activeIndex) {
                      setActiveIndex(index);
                      dragOffset.set(0);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setActiveIndex(index);
                      dragOffset.set(0);
                    }
                  }}
                >
                  <Card
                    className={cn(
                      "w-64 md:w-80 p-8 text-center",
                      isActive ? "border-line-strong" : "border-line/50",
                    )}
                  >
                    <div className="mx-auto size-14 md:size-16 rounded-full bg-accent-fill flex items-center justify-center mb-4">
                      <Icon
                        icon={item.icon}
                        size="md"
                        weight="fill"
                        className="text-on-accent"
                        aria-hidden
                      />
                    </div>
                    <h3 className="text-callout font-semibold">{item.label}</h3>
                    <p className="mt-1.5 text-footnote text-ink-muted">{item.detail}</p>
                  </Card>
                </motion.div>
              );
            })}
          </div>

          {/* Next / Previous controls — always reachable. */}
          <div className="mt-6 flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              disabled={activeIndex === 0}
              onClick={() => {
                if (activeIndex > 0) setActiveIndex(activeIndex - 1);
                dragOffset.set(0);
              }}
              aria-label="Previous feature"
            >
              <ArrowLeft weight="fill" />
            </Button>
            <span className="text-footnote text-ink-muted">
              {activeIndex + 1} of {topics.length}
            </span>
            <Button
              variant="ghost"
              size="sm"
              disabled={isLast}
              onClick={() => {
                if (!isLast) setActiveIndex(activeIndex + 1);
                dragOffset.set(0);
              }}
              aria-label="Next feature"
            >
              <ArrowRight weight="fill" />
            </Button>
          </div>

          <div className="mt-8 flex flex-col sm:flex-row gap-3 w-full max-w-xs px-6 items-center">
            {!isLast ? (
              <Button
                variant="ghost"
                onClick={finishIntro}
                size="sm"
                className="flex-1 sm:flex-none"
              >
                Continue
              </Button>
            ) : (
              <Button
                variant="brand"
                onClick={finishIntro}
                size="sm"
                className="flex-1 sm:flex-none"
              >
                Get started
              </Button>
            )}
            <Button variant="outline" onClick={finishIntro} size="sm">
              Skip
            </Button>
          </div>
        </StepTransition>
      )}
    </section>
  );
}
