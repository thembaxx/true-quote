"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { ArrowUp, PencilSimpleLine, SlidersHorizontal, Stop } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { duration, ease, press, spring } from "@/lib/motion";
import { FILL_INTENT_EVENT, type FillIntentDetail } from "@/lib/refine-event";
import { Tooltip } from "@/components/ui/Tooltip";

/** The unsent follow-up in this tab, kept in session storage like the transcript it becomes. */
export const COMPOSER_DRAFT_KEY = "truequote.composer";

const MAX_FIELD_HEIGHT = 128;
const COMPACT_QUERY = "(max-width: 359px)";
const subscribeCompact = (onChange: () => void) => {
  const query = window.matchMedia(COMPACT_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};
const getCompact = () => window.matchMedia(COMPACT_QUERY).matches;

/**
 * One composer, two positions. Inline under the empty-state question, docked
 * to the bottom of the viewport once a comparison exists. While a run is in
 * flight a stop control takes the leading edge (never Send's slot, so a
 * repeat tap on Send cannot halt the run it started).
 *
 * The docked bar collapses to an "Ask a follow-up" pill while the results are
 * scrolled, but the textarea itself never unmounts: collapsing only changes
 * its dress (placeholder, icons, no send button). A real phone raises its
 * keyboard only for a tap that lands on an editable element that already
 * exists, so the pill is the textarea — the tap focuses it natively. The
 * previous swap (button out, textarea in, focus deferred to a rAF) left the
 * tap with nothing to focus, and the keyboard never came up.
 */
export function IntentBar({
  busy,
  streaming,
  onSubmit,
  onStop,
  dock = "inline",
  whatIfAvailable = false,
  onWhatIf,
}: {
  busy: boolean;
  streaming: boolean;
  onSubmit: (text: string) => void;
  onStop?: () => void;
  dock?: "inline" | "docked";
  whatIfAvailable?: boolean;
  onWhatIf?: () => void;
}) {
  const [value, setValue] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [compactOpen, setCompactOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const compact = useSyncExternalStore(subscribeCompact, getCompact, () => false);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const draftLoaded = useRef(false);
  const statusId = useId();
  const reduceMotion = useReducedMotion();
  const fillTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Visual-only typewriter prefix while a fill types in. The textarea
  // itself always holds the full value from the first tick, so a screen
  // reader focused into the field hears the complete prompt once instead
  // of every intermediate prefix; only this overlay (aria-hidden) animates.
  const [typedFill, setTypedFill] = useState<string | null>(null);
  const stopFill = () => {
    if (fillTimerRef.current) {
      clearInterval(fillTimerRef.current);
      fillTimerRef.current = null;
    }
    setTypedFill(null);
  };

  useEffect(
    () => () => {
      if (fillTimerRef.current) clearInterval(fillTimerRef.current);
    },
    [],
  );

  // Restore the unsent draft from this tab, then keep it there as it changes.
  // Session-scoped like the transcript: closing the tab discards it.
  /* oxlint-disable react/set-state-in-effect -- restoring the tab draft from session storage */
  useEffect(() => {
    draftLoaded.current = true;
    try {
      const draft = window.sessionStorage.getItem(COMPOSER_DRAFT_KEY);
      if (draft) {
        setValue(draft);
        setCollapsed(false);
        setCompactOpen(true);
      }
    } catch {
      // A refused store only costs the restored draft, not this view.
    }
  }, []);
  /* oxlint-enable react/set-state-in-effect */

  useEffect(() => {
    if (!draftLoaded.current) return;
    try {
      if (value) window.sessionStorage.setItem(COMPOSER_DRAFT_KEY, value);
      else window.sessionStorage.removeItem(COMPOSER_DRAFT_KEY);
    } catch {
      // A full or refused store only costs the restored draft.
    }
  }, [value]);

  // An example chip fills the composer (for editing) instead of sending.
  // The fill types itself in (Anything's onboarding composer, translated):
  // seeing the prompt arrive teaches that the box is editable text, in
  // context. User-initiated only, never ambient: any keystroke, tap into
  // the field, or submit cancels it and the full text simply appears, and
  // reduced-motion fills land instantly (the pre-existing behaviour). The
  // textarea value is the full text from the first tick; only the overlay
  // prefix animates, so assistive tech never sees intermediate values.
  useEffect(() => {
    const onFill = (event: Event) => {
      const text = (event as CustomEvent<FillIntentDetail>).detail?.promptText;
      if (!text) return;
      stopFill();
      setCollapsed(false);
      setCompactOpen(true);
      setValue(text);
      fieldRef.current?.focus();
      if (reduceMotion || text.length <= 1) return;
      const chunk = Math.max(1, Math.ceil(text.length / 70));
      let index = chunk;
      setTypedFill(text.slice(0, index));
      fillTimerRef.current = setInterval(() => {
        index += chunk;
        if (index >= text.length) {
          stopFill();
          return;
        }
        setTypedFill(text.slice(0, index));
      }, 12);
    };
    window.addEventListener(FILL_INTENT_EVENT, onFill);
    return () => window.removeEventListener(FILL_INTENT_EVENT, onFill);
    // stopFill only touches a ref, so reduceMotion alone re-registers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduceMotion]);

  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    if (!value) {
      field.style.height = "";
      return;
    }
    field.style.height = "auto";
    field.style.height = `${Math.min(field.scrollHeight, MAX_FIELD_HEIGHT)}px`;
  }, [value]);

  useEffect(() => {
    if (dock !== "docked" || busy) return;
    let last = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const next = window.scrollY;
        // Focusing the field scrolls the page to bring it into view, and the
        // keyboard opening scrolls it again. Collapsing on those scrolls
        // would swap the pill back in mid-tap and drop the keyboard, so a
        // focused field never collapses.
        if (document.activeElement !== fieldRef.current) {
          if (next > last + 28 && next > 320) setCollapsed(true);
          if (next < last - 28) setCollapsed(false);
        }
        last = next;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [dock, busy]);

  const submit = (text: string) => {
    stopFill();
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    try {
      window.sessionStorage.removeItem(COMPOSER_DRAFT_KEY);
    } catch {
      // The saved-value effect clears it again on the next render.
    }
    onSubmit(trimmed);
    setValue("");
    setCollapsed(false);
    setCompactOpen(false);
    // On a compact phone the bar returns to its pill once the run finishes,
    // so the keyboard goes away with the send. Everywhere else the field
    // keeps focus, ready for the next follow-up.
    if (dock === "docked" && compact) fieldRef.current?.blur();
    else fieldRef.current?.focus();
  };

  const handleForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit(value);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // Any key is the user taking over mid-fill: stop the overlay so caret
    // navigation is visible again (arrow/Home keys never fire onChange).
    stopFill();
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit(value);
    }
  };

  const handleFocus = () => {
    setFocused(true);
    setCollapsed(false);
    setCompactOpen(true);
  };

  // Taps on the pill's icon and padding land on the form, not the textarea;
  // focus the (already mounted) field inside the tap's own gesture so the
  // keyboard still comes up.
  const focusField = () => fieldRef.current?.focus();

  const showCollapsed =
    dock === "docked" &&
    !busy &&
    !focused &&
    !value.trim() &&
    (collapsed || (compact && !compactOpen));

  const status = busy
    ? streaming
      ? "Comparing live"
      : "Matching figures"
    : value.trim()
      ? "Enter to send · Shift + Enter for a new line"
      : "";

  const shell = dock === "docked" ? "flex flex-col gap-1" : "flex flex-col gap-2";
  const width = dock === "docked" ? "w-full" : "mx-auto w-full max-w-[52rem]";

  const composerSurface =
    dock === "inline"
      ? "border-line-strong bg-shell shadow-rest"
      : "border-line-strong bg-shell shadow-rest";
  // The focus ring is the .composer-focus-ring pseudo fading on opacity
  // (globals.css): no box-shadow or border-radius is ever transitioned.
  const formClassName = showCollapsed
    ? `composer-focus-ring group/composer relative flex min-h-11 w-full items-center gap-2.5 rounded-input border ${composerSurface} px-3 text-left transition-[border-color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:border-edge focus-within:border-accent`
    : `composer-focus-ring group/composer relative flex items-end gap-1.5 rounded-input border ${composerSurface} p-1.5 transition-[border-color] duration-micro ease-strong-out focus-within:border-accent`;

  const fieldClassName = showCollapsed
    ? "composer-field min-h-11 flex-1 resize-none bg-transparent py-2 text-callout font-normal text-ink outline-none placeholder:text-ink-muted"
    : "composer-field max-h-32 min-h-11 flex-1 resize-none bg-transparent px-3 py-2 text-field text-ink outline-none placeholder:whitespace-nowrap placeholder:text-ink-subtle";

  const placeholder = showCollapsed
    ? "Ask a follow-up"
    : dock === "docked"
      ? "Ask a follow-up…"
      : "e.g. medical aid for a family of four";

  return (
    <div className={shell}>
      <div className={`${width} relative`}>
        <motion.div
          initial={dock === "docked" ? { opacity: 0, y: 16, scale: 0.98 } : false}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={
            dock === "docked" ? spring.gentle : { duration: duration.short, ease: ease.out }
          }
          className="flex flex-col gap-1.5"
        >
          <AnimatePresence initial={false}>
            {dock === "docked" && (status || busy) && (
              <motion.p
                key="composer-status"
                id={statusId}
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -2 }}
                transition={{ duration: duration.micro, ease: ease.out }}
                className="min-h-6 px-1 text-footnote text-ink-subtle"
              >
                {status}
              </motion.p>
            )}
          </AnimatePresence>

          {/* The landing composer carries its label above the field, where
              it stays while typing; the docked follow-up keeps the sr-only
              label because the dock has no room for a visible one. */}
          {dock === "inline" && (
            <label
              htmlFor="intent"
              className="mb-1 block px-1 text-footnote font-medium text-ink-muted"
            >
              What are you comparing?
            </label>
          )}

          <form
            onSubmit={handleForm}
            onClick={showCollapsed ? focusField : undefined}
            aria-busy={busy}
            className={formClassName}
          >
            {dock === "docked" && (
              <label htmlFor="intent" className="sr-only">
                Ask a follow-up
              </label>
            )}

            {whatIfAvailable && onWhatIf && !showCollapsed && (
              <Tooltip label="Adjust details. Recomputes on this device; nothing is sent">
                <motion.button
                  type="button"
                  onClick={onWhatIf}
                  aria-label="Open adjust details controls"
                  whileTap={press}
                  transition={spring.snappy}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-xs text-ink transition-[background-color,color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <SlidersHorizontal aria-hidden className="size-5" />
                </motion.button>
              </Tooltip>
            )}

            {/* Stop sits at the leading edge while a run is in flight, never
                in the Send button's trailing slot: an impatient second tap
                where Send just was must not halt the run it started. */}
            <AnimatePresence initial={false}>
              {busy && onStop && !showCollapsed && (
                <Tooltip key="stop-btn" label="Stop. A partial answer can't be shortlisted">
                  <motion.button
                    type="button"
                    onClick={onStop}
                    aria-label="Stop this comparison"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    whileTap={press}
                    transition={spring.snappy}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-fill text-on-accent transition-opacity duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <Stop aria-hidden className="size-3.5" weight="fill" />
                  </motion.button>
                </Tooltip>
              )}
            </AnimatePresence>

            <div className="relative min-w-0 flex-1">
              <textarea
                ref={fieldRef}
                id="intent"
                rows={1}
                value={value}
                onChange={(event) => {
                  // A call here is the user taking over mid-fill (the
                  // overlay ticks never touch this field's value), so the
                  // fill stops and their edit stands.
                  stopFill();
                  setValue(event.target.value);
                }}
                onPointerDown={() => stopFill()}
                onKeyDown={handleKeyDown}
                onFocus={handleFocus}
                onBlur={() => setFocused(false)}
                readOnly={busy}
                aria-describedby={dock === "docked" && status ? statusId : undefined}
                placeholder={placeholder}
                autoComplete="off"
                enterKeyHint="send"
                style={
                  typedFill !== null && !showCollapsed
                    ? { color: "transparent", caretColor: "transparent" }
                    : undefined
                }
                className={`${fieldClassName} w-full`}
              />
              {typedFill !== null && !showCollapsed && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words px-3 py-2 text-field text-ink"
                >
                  {typedFill}
                </div>
              )}
            </div>

            <AnimatePresence initial={false} mode="popLayout">
              {showCollapsed ? (
                // A pencil, not the send arrow: tapping the pill only opens
                // the field for writing (the form focus above), so the glyph
                // must not copy the enabled Send button beside it when the
                // bar expands. Same tap-to-compose meaning as the example
                // rows on the entry screen.
                <motion.span
                  key="pencil"
                  aria-hidden
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: duration.micro, ease: ease.out }}
                  className="pointer-events-none grid size-8 shrink-0 place-items-center rounded-full bg-accent-fill text-on-accent"
                >
                  <PencilSimpleLine className="size-4" weight="bold" />
                </motion.span>
              ) : (
                // The motion wrapper is the AnimatePresence child: exits do
                // not reliably track through Tooltip's cloned trigger.
                <motion.span
                  key="send"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: duration.micro, ease: ease.out }}
                  className="inline-flex shrink-0"
                >
                  <Tooltip label="Send and compare">
                    <motion.button
                      type="submit"
                      disabled={busy || !value.trim()}
                      aria-label="Send and compare"
                      whileTap={busy || !value.trim() ? undefined : press}
                      transition={spring.snappy}
                      className={`inline-flex shrink-0 items-center justify-center rounded-full transition-[background-color,color] duration-micro ease-strong-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${dock === "inline" ? "size-14" : "size-11"} ${
                        !busy && value.trim()
                          ? "bg-accent-fill text-on-accent [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep"
                          : "bg-muted text-ink-subtle"
                      }`}
                    >
                      <ArrowUp
                        aria-hidden
                        className={dock === "inline" ? "size-6" : "size-4"}
                        weight="bold"
                      />
                    </motion.button>
                  </Tooltip>
                </motion.span>
              )}
            </AnimatePresence>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
