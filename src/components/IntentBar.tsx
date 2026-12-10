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
import { AnimatePresence, motion } from "motion/react";
import { ease, press, spring } from "@/lib/motion";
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
 * flight the send button morphs cleanly into a stop control.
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
  useEffect(() => {
    const onFill = (event: Event) => {
      const text = (event as CustomEvent<FillIntentDetail>).detail?.promptText;
      if (!text) return;
      setValue(text);
      setCollapsed(false);
      setCompactOpen(true);
      fieldRef.current?.focus();
    };
    window.addEventListener(FILL_INTENT_EVENT, onFill);
    return () => window.removeEventListener(FILL_INTENT_EVENT, onFill);
  }, []);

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
    dock === "inline" ? "border-line bg-surface-raised" : "border-edge bg-surface-raised";
  const formClassName = showCollapsed
    ? `squircle group/composer relative flex min-h-12 w-full items-center gap-2.5 rounded-row border ${composerSurface} px-3 text-left transition-[border-color,box-shadow] duration-link-quick ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:border-ink-subtle focus-within:border-accent focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent)_14%,transparent)]`
    : `squircle group/composer relative flex items-end gap-1.5 rounded-row border ${composerSurface} p-1.5 transition-[border-color,box-shadow] duration-link-quick ease-strong-out focus-within:border-accent focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent)_14%,transparent)]`;

  const fieldClassName = showCollapsed
    ? "squircle composer-field min-h-12 flex-1 resize-none bg-transparent py-2.5 text-callout font-normal text-ink outline-none placeholder:text-ink-muted"
    : "squircle composer-field max-h-32 min-h-12 flex-1 resize-none bg-transparent px-3 py-2.5 text-field text-ink outline-none placeholder:text-ink-subtle";

  const placeholder = showCollapsed
    ? "Ask a follow-up"
    : dock === "docked"
      ? "Ask a follow-up…"
      : "What are you comparing?";

  return (
    <div className={shell}>
      <div className={`${width} relative`}>
        <motion.div
          initial={dock === "docked" ? { opacity: 0, y: 16, scale: 0.98 } : false}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={dock === "docked" ? spring.gentle : { duration: 0.18, ease: ease.out }}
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
                transition={{ duration: 0.16 }}
                className="min-h-6 px-1 text-footnote text-ink-subtle"
              >
                {status}
              </motion.p>
            )}
          </AnimatePresence>

          <form
            onSubmit={handleForm}
            onClick={showCollapsed ? focusField : undefined}
            aria-busy={busy}
            className={formClassName}
          >
            <label htmlFor="intent" className="sr-only">
              {dock === "docked" ? "Ask a follow-up" : "Describe what you need to compare"}
            </label>

            {whatIfAvailable && onWhatIf && !showCollapsed && (
              <Tooltip label="Adjust details. Recomputes on this device; nothing is sent">
                <motion.button
                  type="button"
                  onClick={onWhatIf}
                  aria-label="Open adjust details controls"
                  whileTap={press}
                  transition={spring.snappy}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-xs text-ink transition-[background-color,color] duration-link-quick ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <SlidersHorizontal aria-hidden className="size-5" />
                </motion.button>
              </Tooltip>
            )}

            <textarea
              ref={fieldRef}
              id="intent"
              rows={1}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={handleFocus}
              onBlur={() => setFocused(false)}
              readOnly={busy}
              aria-describedby={dock === "docked" && status ? statusId : undefined}
              placeholder={placeholder}
              autoComplete="off"
              enterKeyHint="send"
              className={fieldClassName}
            />

            {showCollapsed ? (
              // A pencil, not the send arrow: tapping the pill only opens
              // the field for writing (the form focus above), so the glyph
              // must not copy the enabled Send button beside it when the
              // bar expands. Same tap-to-compose meaning as the example
              // rows on the entry screen.
              <span
                aria-hidden
                className="pointer-events-none grid size-8 shrink-0 place-items-center rounded-full bg-accent-fill text-on-accent"
              >
                <PencilSimpleLine className="size-4" weight="bold" />
              </span>
            ) : (
              <AnimatePresence mode="popLayout" initial={false}>
                {busy ? (
                  <Tooltip key="stop-btn" label="Stop. A partial answer can't be shortlisted">
                    <motion.button
                      type="button"
                      onClick={onStop}
                      aria-label="Stop this comparison"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      whileTap={onStop ? press : undefined}
                      transition={spring.snappy}
                      className="squircle inline-flex size-11 shrink-0 items-center justify-center rounded-control bg-accent-fill text-on-accent transition-[opacity,border-radius] duration-link-quick ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:rounded-full [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <Stop aria-hidden className="size-3.5" weight="fill" />
                    </motion.button>
                  </Tooltip>
                ) : (
                  <Tooltip key="send-btn" label="Send request">
                    <motion.button
                      type="submit"
                      disabled={!value.trim()}
                      aria-label="Send request"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      whileTap={value.trim() ? press : undefined}
                      transition={spring.snappy}
                      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-[background-color,color] duration-link-quick ease-strong-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                        value.trim()
                          ? "bg-accent-fill text-on-accent [@media(hover:hover)_and_(pointer:fine)]:hover:bg-accent-deep"
                          : "bg-muted text-ink-subtle"
                      }`}
                    >
                      <ArrowUp aria-hidden className="size-4" weight="bold" />
                    </motion.button>
                  </Tooltip>
                )}
              </AnimatePresence>
            )}
          </form>
        </motion.div>
      </div>
    </div>
  );
}
