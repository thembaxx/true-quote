"use client";

import { AnimatePresence, motion } from "motion/react";
import { spring } from "@/lib/motion";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { BrandMark } from "@/components/brand";

interface SplashLogoProps {
  /** While true the splash is visible. When it flips false the exit motion
   * plays before the overlay unmounts, so the parent can safely swap content
   * without a flashing layout shift (cancellation-safe). */
  show: boolean;
  /** Runs after the exit motion finishes. */
  onExitComplete?: () => void;
}

/** Tiimo splash logo, original to QuoteDesk.
 *
 * Upon launch a small central dot draws into a ring and resolves into the
 * brand mark at the same fixed centre — the single visual anchor. The wordmark
 * stays static while an award badge fades and slides up from the bottom of a
 * dark starry gradient background.
 *
 * Cancellation: the overlay only leaves the DOM once `show` is false and the
 * exit motion has completed (`onExitComplete`), so a mid-animation state
 * change never leaves a half-painted layer behind.
 *
 * Hit testing: while visible the layer is decorative (`aria-hidden`) and only
 * briefly pointer-interactive; once hidden or exiting it reverts to
 * `pointer-events: none` so taps and keyboard reach the desk underneath.
 *
 * Reduced motion: the dot → ring → mark choreography collapses to an instant
 * mark reveal; nothing translates or scales.
 */
export function SplashLogo({ show, onExitComplete }: SplashLogoProps) {
  const reduced = useAppReducedMotion();

  const base = {
    bg: "radial-gradient(circle at 50% 40%, #1b1233 0%, #0a0a16 55%, #07050f 100%)",
    stars:
      "radial-gradient(1px 1px at 20px 30px, #ffffff, transparent), " +
      "radial-gradient(1px 1px at 90px 110px, #ffffff, transparent), " +
      "radial-gradient(1px 1px at 150px 60px, #ffffff, transparent), " +
      "radial-gradient(1px 1px at 60px 180px, #ffffff, transparent), " +
      "radial-gradient(1px 1px at 190px 150px, #ffffff, transparent)",
  };

  const enter = reduced
    ? { opacity: 1, transition: { duration: 0.2 } }
    : {
        opacity: 1,
        transition: { ...spring.gentle },
      };
  const exit = { opacity: 0, transition: spring.gentle };

  return (
    <AnimatePresence mode="wait" onExitComplete={onExitComplete}>
      {show && (
        <motion.div
          initial={{ opacity: 0, pointerEvents: "none" }}
          animate={enter}
          exit={exit}
          data-splash-logo=""
          data-testid="splash"
          aria-hidden
          className="fixed inset-0 z-[75] flex flex-col items-center justify-center pointer-events-none text-white"
          style={{ background: base.bg, pointerEvents: "none" }}
        >
          {/* Static star field: never animated, never interactive. Always
           * rendered so the tree matches the server under reduced motion;
           * reduced-motion users still see the decoration. */}
          <div
            className="absolute inset-0 pointer-events-none opacity-30"
            style={{
              backgroundImage: base.stars,
              backgroundRepeat: "repeat",
              backgroundSize: "220px 220px",
            }}
          />

          {/* Animated mark: dot draws into a ring, then resolves into the logo. */}
          <motion.div
            initial={reduced ? { opacity: 0 } : { scale: 0.5, opacity: 0 }}
            animate={
              reduced
                ? { opacity: 1, transition: { duration: 0.2 } }
                : {
                    scale: 1,
                    opacity: 1,
                    transition: { ...spring.gentle, delay: 0.15 },
                  }
            }
            exit={{ opacity: 0, scale: 0.95, transition: spring.gentle }}
            className="relative shrink-0 flex items-center gap-2"
          >
            <motion.circle
              cx={24}
              cy={24}
              r={12}
              stroke="currentColor"
              strokeWidth="4"
              fill="none"
              strokeLinecap="round"
              initial={
                reduced
                  ? { scale: 1, opacity: 1, strokeDashoffset: 0 }
                  : {
                      scale: 0.4,
                      opacity: 0,
                      strokeDasharray: 24 * 2 * Math.PI,
                      strokeDashoffset: 24 * 2 * Math.PI,
                    }
              }
              animate={
                reduced
                  ? { scale: 1, opacity: 1, strokeDashoffset: 0, transition: { duration: 0 } }
                  : {
                      scale: 1,
                      opacity: 1,
                      strokeDashoffset: 0,
                      transition: {
                        scale: { ...spring.gentle, delay: 0.05 },
                        opacity: { duration: 0.18 },
                        strokeDashoffset: { duration: 0.55, ease: "easeInOut" },
                      },
                    }
              }
              exit={{ opacity: 0, scale: 0.6, transition: spring.gentle }}
              className="shrink-0"
            />
            <motion.div
              initial={{ scale: reduced ? 1 : 0.6, opacity: reduced ? 1 : 0 }}
              animate={{
                scale: 1,
                opacity: 1,
                transition: reduced ? { duration: 0.2 } : { ...spring.gentle, delay: 0.6 },
              }}
              exit={{ opacity: 0, scale: 0.95, transition: spring.gentle }}
              className="shrink-0"
            >
              <BrandMark className="size-14 text-white" />
            </motion.div>
          </motion.div>

          {/* Static wordmark, never animated off-centre. */}
          <motion.span
            initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 8 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: reduced ? { duration: 0.2 } : { ...spring.gentle, delay: 0.45 },
            }}
            exit={{ opacity: 0, y: 4, transition: spring.gentle }}
            className="mt-3 text-xl font-display font-semibold tracking-tight"
          >
            QuoteDesk
          </motion.span>

          {/* Badge: fades and slides up from the bottom. */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: reduced ? { duration: 0.2 } : { ...spring.gentle, delay: 1.0 },
            }}
            exit={{ opacity: 0, y: 28, transition: spring.gentle }}
            className="mt-12 shrink-0 rounded-full border border-white/30 bg-white/10 px-3.5 py-1.5 text-xs font-medium backdrop-blur"
          >
            ClearCompare SA
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
