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
import {
  ArrowUp,
  BookmarkSimple,
  PencilSimpleLine,
  SlidersHorizontal,
  Stop,
  X,
} from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { duration, ease, press, spring } from "@/lib/motion";
import { FILL_INTENT_EVENT, type FillIntentDetail } from "@/lib/refine-event";
import { savedCheckAgeLabel, type SavedCheck } from "@/lib/saved-checks";
import { savedCheckDueNote } from "@/components/RateCardNote";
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
  savedChecks,
  savedChecksHint = false,
  onInvokeSavedCheck,
  onRemoveSavedCheck,
  onClearSavedChecks,
}: {
  busy: boolean;
  streaming: boolean;
  onSubmit: (text: string) => void;
  onStop?: () => void;
  dock?: "inline" | "docked";
  whatIfAvailable?: boolean;
  onWhatIf?: () => void;
  /** Kept comparison intents for the menu above the composer. Undefined hides the button. */
  savedChecks?: readonly SavedCheck[];
  /** Teaches the placeholder once, until a saved check is first reopened. */
  savedChecksHint?: boolean;
  onInvokeSavedCheck?: (key: string) => void;
  onRemoveSavedCheck?: (key: string) => void;
  onClearSavedChecks?: () => void;
}) {
  const [value, setValue] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [compactOpen, setCompactOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const [checksOpen, setChecksOpen] = useState(false);
  // One clock reading at mount: the age and due notes in the menu only need
  // day-level truth, and render stays free of impure calls.
  const [mountedAt] = useState(() => Date.now());
  const checksRef = useRef<HTMLDivElement>(null);
  const bookmarkRef = useRef<HTMLButtonElement>(null);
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

  // The saved-checks menu closes on Escape and on a tap outside it. The field
  // stays mounted throughout, so closing never costs keyboard focus by itself.
  useEffect(() => {
    if (!checksOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (checksRef.current && !checksRef.current.contains(event.target as Node)) {
        setChecksOpen(false);
      }
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setChecksOpen(false);
        bookmarkRef.current?.focus();
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [checksOpen]);

  // Opening the menu lands focus on its first row; with nothing kept there is
  // no row to land on and focus stays on the toggle, which is the whole menu.
  useEffect(() => {
    if (!checksOpen) return;
    checksRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [checksOpen]);

  // Arrow keys walk the kept checks while the menu is open. The rows stay
  // ordinary tab stops too, so touch and keyboard reach the same list.
  const handleChecksKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    const items = [
      ...(checksRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []),
    ];
    if (items.length === 0) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLElement);
    let nextIndex = 0;
    if (event.key === "ArrowDown") nextIndex = current < 0 ? 0 : (current + 1) % items.length;
    else if (event.key === "ArrowUp")
      nextIndex = current < 0 ? items.length - 1 : (current - 1 + items.length) % items.length;
    else if (event.key === "End") nextIndex = items.length - 1;
    items[nextIndex]?.focus();
  };

  // Removing from the menu unmounts the clicked control, so focus returns to
  // the toggle that owns the menu instead of falling to the page.
  const removeSavedCheck = (check: SavedCheck) => {
    if (busy || !onRemoveSavedCheck) return;
    onRemoveSavedCheck(check.key);
    bookmarkRef.current?.focus();
  };

  const clearSavedChecks = () => {
    if (busy || !onClearSavedChecks) return;
    onClearSavedChecks();
    bookmarkRef.current?.focus();
  };

  // A saved check fills the box for editing, exactly like an example row: it
  // never sends, and the engines price the edited ask from scratch.
  const pickSavedCheck = (check: SavedCheck) => {
    if (busy) return;
    setValue(check.fillText);
    setCollapsed(false);
    setCompactOpen(true);
    setChecksOpen(false);
    onInvokeSavedCheck?.(check.key);
    fieldRef.current?.focus();
  };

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
      ? savedChecksHint
        ? "Ask, or open a check…"
        : "Ask a follow-up…"
      : "What are you comparing?";

  return (
    <div className={shell}>
      <div ref={checksRef} className={`${width} relative`}>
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

          {/* Saved checks, anchored above the composer the way the empty
              state's examples sit under it: tap to fill, never to send. */}
          <AnimatePresence initial={false}>
            {checksOpen && savedChecks && (
              <motion.div
                key="saved-checks"
                role="menu"
                aria-label="Saved checks"
                onKeyDown={handleChecksKeyDown}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -2 }}
                transition={spring.gentle}
                className="squircle absolute inset-x-0 bottom-full z-30 mb-2 max-h-[min(26rem,72vh)] overflow-y-auto rounded-card border border-line-strong bg-shell p-1.5 shadow-rest"
              >
                <p className="px-3 pb-1 pt-2 text-caption font-semibold text-ink-subtle">
                  Saved checks
                </p>
                {savedChecks.length === 0 ? (
                  <p className="px-3 py-2 text-footnote text-ink-muted">
                    No saved checks yet. Compare the same thing a few times and the offer to save it
                    appears on the checked turn.
                  </p>
                ) : (
                  <>
                    <ul className="flex flex-col">
                      {savedChecks.map((check) => {
                        const due = savedCheckDueNote(
                          check.category,
                          check.savedAt,
                          new Date(mountedAt),
                        );
                        return (
                          <li key={check.key} className="flex items-center gap-1">
                            <motion.button
                              type="button"
                              role="menuitem"
                              disabled={busy}
                              onClick={() => pickSavedCheck(check)}
                              whileTap={busy ? undefined : press}
                              transition={spring.snappy}
                              className="flex min-h-13 min-w-0 flex-1 flex-col justify-center rounded-row px-3 py-2 text-left transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                            >
                              <span className="text-callout font-medium text-ink">
                                {check.label}
                              </span>
                              <span className="truncate text-caption tabular-nums text-ink-muted">
                                {check.detail} · {savedCheckAgeLabel(check.savedAt, mountedAt)}
                              </span>
                              {due && (
                                <span className="text-caption font-medium text-warn">{due}</span>
                              )}
                            </motion.button>
                            {onRemoveSavedCheck && (
                              <motion.button
                                type="button"
                                disabled={busy}
                                onClick={() => removeSavedCheck(check)}
                                aria-label={`Remove ${check.label}`}
                                whileTap={busy ? undefined : press}
                                transition={spring.snappy}
                                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
                              >
                                <X aria-hidden className="size-4" />
                              </motion.button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                    {onClearSavedChecks && (
                      <div className="mt-1.5 flex justify-end border-t border-line/70 px-1 pt-1.5">
                        <motion.button
                          type="button"
                          disabled={busy}
                          onClick={clearSavedChecks}
                          whileTap={busy ? undefined : press}
                          transition={spring.snappy}
                          className="inline-flex min-h-11 items-center rounded-full px-3 text-footnote font-semibold text-ink-muted transition-colors duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
                        >
                          Clear all checks
                        </motion.button>
                      </div>
                    )}
                  </>
                )}
              </motion.div>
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
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-xs text-ink transition-[background-color,color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <SlidersHorizontal aria-hidden className="size-5" />
                </motion.button>
              </Tooltip>
            )}

            {savedChecks && !showCollapsed && (
              <Tooltip label="Saved checks. Reopen a comparison you keep asking for">
                <motion.button
                  ref={bookmarkRef}
                  type="button"
                  disabled={busy}
                  onClick={() => setChecksOpen((open) => !open)}
                  aria-label="Saved checks"
                  aria-expanded={checksOpen}
                  aria-haspopup="menu"
                  whileTap={busy ? undefined : press}
                  transition={spring.snappy}
                  className="inline-flex size-11 shrink-0 items-center justify-center rounded-xs text-ink transition-[background-color,color] duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60"
                >
                  <BookmarkSimple
                    aria-hidden
                    className="size-5"
                    weight={checksOpen ? "fill" : "regular"}
                  />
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
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-accent-fill text-on-accent transition-opacity duration-micro ease-strong-out [@media(hover:hover)_and_(pointer:fine)]:hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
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
                      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-[background-color,color] duration-micro ease-strong-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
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
