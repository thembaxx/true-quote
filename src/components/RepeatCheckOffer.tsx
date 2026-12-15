"use client";

import { useEffect, useRef, useState } from "react";
import { BookmarkSimple, Check } from "@phosphor-icons/react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import { Dots } from "@/components/ui/Dots";
import { press, spring } from "@/lib/motion";

/** How long the saving beat shows before the saved line settles. */
const SAVING_MS = 600;

// An outgoing animation can outlive the save. Never leave a second action active.
function ActiveActions({ children }: { children: React.ReactNode }) {
  const present = useIsPresent();
  if (!present) return null;
  return <>{children}</>;
}

/**
 * The saved-check offer on a matched turn: one card that morphs offer, saving,
 * saved, so keeping a repeat comparison never navigates away from the answer
 * it came from. It renders only beneath a verified turn (see AssistantReply),
 * after the deck and its receipt, so it can never sit above a price or a catch.
 * Saving writes the check on the device; reopening it later fills the composer
 * and the figures are checked afresh, exactly as the shelf re-proposes a quote.
 */
export function RepeatCheckOffer({
  label,
  detail,
  count,
  saved,
  onSave,
  onDismiss,
  onUndo,
}: {
  label: string;
  detail: string;
  /** Priced turns with this shape so far, this one included. */
  count: number;
  /** True once the check is kept on this device. */
  saved: boolean;
  onSave: () => void;
  onDismiss: () => void;
  onUndo: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const blurMask = reduceMotion ? "blur(0px)" : "blur(2px)";
  const [saving, setSaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const phase = saving ? "saving" : saved ? "saved" : "offer";
  const times = `${count} ${count === 1 ? "time" : "times"}`;

  const save = () => {
    setSaving(true);
    onSave();
    timer.current = setTimeout(() => setSaving(false), SAVING_MS);
  };

  return (
    <section aria-label="Save this comparison as a check" className="w-full">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={phase}
          initial={{ opacity: 0, y: 4, filter: blurMask }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -3, filter: blurMask }}
          transition={spring.snappy}
          className="squircle flex flex-col gap-3 rounded-card border border-line bg-shell p-4 shadow-rest"
        >
          <div className="flex items-start gap-3">
            <span
              aria-hidden
              className="grid size-11 shrink-0 place-items-center rounded-xs bg-inset text-ink-muted"
            >
              {phase === "saved" ? (
                reduceMotion ? (
                  <Check className="size-5 text-verify" weight="bold" />
                ) : (
                  <motion.span
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={spring.bouncy}
                    className="inline-flex"
                  >
                    <Check className="size-5 text-verify" weight="bold" />
                  </motion.span>
                )
              ) : phase === "saving" ? (
                <Dots tone="accent" />
              ) : (
                <BookmarkSimple className="size-5" />
              )}
            </span>

            {phase === "offer" && (
              <div className="flex min-w-0 flex-col gap-1">
                <h3 className="text-callout font-semibold text-ink">Save this as a check?</h3>
                <p className="text-footnote text-ink-muted">
                  You have compared {label.toLowerCase()} ({detail}) {times}. Save it and reopen it
                  from the box below. Figures are checked afresh every time.
                </p>
              </div>
            )}

            {phase === "saving" && (
              <p role="status" aria-live="polite" className="flex min-h-11 flex-col justify-center">
                <span className="text-callout font-semibold text-ink">Saving check</span>
                <span className="text-caption tabular-nums text-ink-muted">
                  {label} · {detail}
                </span>
              </p>
            )}

            {phase === "saved" && (
              <div role="status" className="flex min-h-11 min-w-0 flex-col justify-center gap-0.5">
                <p className="text-callout text-ink">
                  <span className="font-semibold">Saved</span>
                  <span className="tabular-nums text-ink-muted">
                    {" "}
                    · {label} · {detail}
                  </span>
                </p>
                <p className="text-caption text-ink-subtle">
                  Reopen it from the box below any time.
                </p>
              </div>
            )}
          </div>

          <ActiveActions>
            {phase === "offer" && (
              <div className="flex items-center justify-end gap-2">
                <motion.button
                  type="button"
                  onClick={onDismiss}
                  whileTap={press}
                  transition={spring.snappy}
                  className="inline-flex min-h-11 items-center rounded-full bg-muted px-4 text-footnote font-semibold text-ink transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Not now
                </motion.button>
                <motion.button
                  type="button"
                  onClick={save}
                  whileTap={press}
                  transition={spring.snappy}
                  className="inline-flex min-h-11 items-center rounded-full bg-accent-fill px-4 text-footnote font-semibold text-on-accent transition-opacity duration-micro ease-strong-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-90"
                >
                  Save check
                </motion.button>
              </div>
            )}

            {phase === "saved" && (
              <div className="flex items-center justify-end">
                <motion.button
                  type="button"
                  onClick={onUndo}
                  whileTap={press}
                  transition={spring.snappy}
                  className="inline-flex min-h-11 items-center rounded-full px-4 text-footnote font-semibold text-ink-muted transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Undo
                </motion.button>
              </div>
            )}
          </ActiveActions>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
