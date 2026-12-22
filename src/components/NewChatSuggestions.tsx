"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ElementType,
  type FocusEvent as ReactFocusEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bank,
  Car,
  CaretRight,
  CreditCard,
  Heart,
  Heartbeat,
  Pause,
  Play,
  ShieldCheck,
  Sparkle,
} from "@phosphor-icons/react";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useAppReducedMotion } from "@/components/motion/primitives";
import {
  ENTRY_SAMPLE_NOTICE,
  NEW_CHAT_SUGGESTION_ROUNDS,
  type EntrySuggestion,
} from "@/lib/entry-data";
import { duration, ease } from "@/lib/motion";
import { dispatchFillIntent } from "@/lib/refine-event";

/* ------------------------------------------------------------------ *
 * NewChatSuggestions
 *
 * An original take on the Grok "new chat suggestions pop" (open-ui
 * shots/1025): a pair of prompt pills above the entry composer that quietly
 * cycles to fresh ideas while the welcome desk is idle.
 *
 * Rest
 *   Two 44px pills sit in a fixed-height stage, so cycling never nudges the
 *   composer or anything below it.
 * Cycle
 *   Every SUGGESTION_CYCLE_MS the old pair fades while drifting down and out;
 *   the incoming pair starts above and fades while sliding down into place.
 *   `mode="wait"` keeps a single interactive set in the DOM, and the leaving
 *   set turns off pointer events so a fading pill can never be activated.
 * Cancellation
 *   The timer is a rescheduling timeout, not an interval: hovering (mouse),
 *   pressing (any pointer, including touch), focusing a pill, focusing the
 *   composer, hiding the tab, pausing, or unmounting clears it. A cancelled
 *   touch or a release outside the strip clears the pressed state without
 *   choosing anything; activation happens only on a completed click. Rapid
 *   Next presses advance once per press through a ref, so none are lost.
 * Keyboard
 *   Pills and the Next / Pause controls are real buttons (Enter / Space).
 *   Auto-cycling pauses while a pill has focus so the focused idea is never
 *   swapped out from under the keyboard. Manual changes are announced in a
 *   polite status region; automatic ones stay silent.
 * Reduced motion
 *   The same swap keeps only a short opacity fade: no vertical travel, and
 *   Button drops its press scale. Functionality is unchanged.
 * ------------------------------------------------------------------ */

export const SUGGESTION_CYCLE_MS = 6_000;
const SLIDE_PX = 14;

const SUGGESTION_ICONS: Record<string, ElementType> = {
  "medical-aid": Heartbeat,
  "car-cover": Car,
  "personal-loan": Bank,
  "credit-card": CreditCard,
  "hospital-plan": ShieldCheck,
  "life-cover": Heart,
};

export function NewChatSuggestions({
  ready = true,
  suspended = false,
}: {
  ready?: boolean;
  /** True while focus sits in the composer, so typing is never interrupted. */
  suspended?: boolean;
}) {
  const reduce = useAppReducedMotion();
  const noticeId = useId();
  const [round, setRound] = useState(0);
  const roundRef = useRef(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressing, setPressing] = useState(false);
  const [pillFocused, setPillFocused] = useState(false);
  const [documentHidden, setDocumentHidden] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const advance = useCallback((announce: boolean) => {
    const next = (roundRef.current + 1) % NEW_CHAT_SUGGESTION_ROUNDS.length;
    roundRef.current = next;
    setRound(next);
    if (announce) {
      const labels = NEW_CHAT_SUGGESTION_ROUNDS[next].suggestions.map(
        (suggestion) => suggestion.label,
      );
      setAnnouncement(`Suggested prompts: ${labels.join(", ")}`);
    } else {
      // Keep automatic swaps silent and let a later manual change announce
      // its text even if it matches the previous announcement.
      setAnnouncement("");
    }
  }, []);

  // A hidden tab must not burn through rounds; resync on return.
  useEffect(() => {
    const sync = () => setDocumentHidden(document.visibilityState === "hidden");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  // Catch a release that ends outside the strip, and a cancelled pointer.
  useEffect(() => {
    if (!pressing) return;
    const release = () => setPressing(false);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, [pressing]);

  const paused =
    !ready || userPaused || suspended || hovered || pressing || pillFocused || documentHidden;

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => advance(false), SUGGESTION_CYCLE_MS);
    return () => window.clearTimeout(timer);
  }, [advance, paused, round]);

  const choose = useCallback((suggestion: EntrySuggestion) => {
    // Same channel as every example chip: fill the composer for editing,
    // never send on the person's behalf.
    dispatchFillIntent(suggestion.prompt);
  }, []);

  const onPointerEnter = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") setHovered(true);
  }, []);

  const onPointerLeave = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") setHovered(false);
    setPressing(false);
  }, []);

  const onPointerDown = useCallback(() => setPressing(true), []);
  const onPointerUp = useCallback(() => setPressing(false), []);
  const onPointerCancel = useCallback(() => setPressing(false), []);

  // Only a focused *pill* pauses the timer; focus on Next or Pause must not
  // silently keep the cycle paused after the person presses Resume.
  const insidePillSet = (node: EventTarget | null) =>
    node instanceof Element && Boolean(node.closest("[data-suggestion-set]"));

  const onFocusCapture = useCallback((event: ReactFocusEvent<HTMLDivElement>) => {
    if (insidePillSet(event.target)) setPillFocused(true);
  }, []);

  const onBlurCapture = useCallback((event: ReactFocusEvent<HTMLDivElement>) => {
    if (!insidePillSet(event.relatedTarget)) setPillFocused(false);
  }, []);

  const activeRound = NEW_CHAT_SUGGESTION_ROUNDS[round];

  return (
    <div
      data-new-chat-suggestions=""
      data-paused={paused || undefined}
      className="mx-auto flex w-full max-w-[34rem] flex-col items-center gap-1"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
    >
      <div className="relative flex min-h-[3.5rem] w-full items-center justify-center overflow-hidden px-2 max-[359px]:min-h-[6.5rem]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeRound.id}
            role="group"
            aria-label="Suggested prompts"
            aria-describedby={noticeId}
            data-suggestion-set={activeRound.id}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: -SLIDE_PX }}
            animate={
              reduce
                ? { opacity: 1, transition: { duration: 0.15, ease: ease.out } }
                : { opacity: 1, y: 0, transition: { duration: duration.short, ease: ease.out } }
            }
            exit={
              reduce
                ? {
                    opacity: 0,
                    pointerEvents: "none",
                    transition: { duration: 0.1, ease: ease.out },
                  }
                : {
                    opacity: 0,
                    y: SLIDE_PX,
                    pointerEvents: "none",
                    transition: { duration: duration.micro, ease: ease.out },
                  }
            }
            className="flex flex-wrap items-center justify-center gap-2 max-[359px]:flex-col"
          >
            {activeRound.suggestions.map((suggestion) => (
              <Button
                key={suggestion.id}
                type="button"
                variant="secondary"
                size="sm"
                disabled={!ready}
                icon={
                  <Icon
                    icon={SUGGESTION_ICONS[suggestion.id] ?? Sparkle}
                    size="sm"
                    className="size-4 text-ink-muted"
                  />
                }
                onClick={() => choose(suggestion)}
                className="rounded-pill border-line/80 bg-shell px-3.5 font-medium shadow-rest"
              >
                {suggestion.label}
              </Button>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex w-full items-center justify-between gap-2 px-1">
        <p id={noticeId} className="min-w-0 flex-1 text-footnote text-ink-muted text-pretty">
          {ENTRY_SAMPLE_NOTICE}
        </p>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!ready}
            icon={<Icon icon={CaretRight} size="sm" weight="bold" />}
            aria-label="Next suggestions"
            onClick={() => advance(true)}
            className="w-11 rounded-pill px-0 text-ink-muted"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!ready}
            icon={<Icon icon={userPaused ? Play : Pause} size="sm" weight="fill" />}
            aria-label={userPaused ? "Resume suggestions" : "Pause suggestions"}
            onClick={() => setUserPaused((paused) => !paused)}
            className="w-11 rounded-pill px-0 text-ink-muted"
          />
        </div>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
