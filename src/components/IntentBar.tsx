"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, SlidersHorizontal, Stop } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { press, spring } from "@/lib/motion";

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
  const compact = useSyncExternalStore(subscribeCompact, getCompact, () => false);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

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
        if (next > last + 28 && next > 320) setCollapsed(true);
        if (next < last - 28) setCollapsed(false);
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
    onSubmit(trimmed);
    setValue("");
    setCollapsed(false);
    setCompactOpen(false);
    fieldRef.current?.focus();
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

  const expand = () => {
    setCollapsed(false);
    setCompactOpen(true);
    window.requestAnimationFrame(() => fieldRef.current?.focus());
  };

  const showCollapsed =
    dock === "docked" && !busy && !value.trim() && (collapsed || (compact && !compactOpen));

  const status = busy
    ? streaming
      ? "Comparing live"
      : "Checking rate tables"
    : value.trim()
      ? "Enter to send · Shift + Enter for a new line"
      : "";

  const shell = dock === "docked" ? "flex flex-col gap-1" : "flex flex-col gap-2";
  const width = dock === "docked" ? "w-full" : "mx-auto w-full max-w-[52rem]";

  return (
    <div className={shell}>
      <div className={width}>
        <AnimatePresence mode="wait" initial={false}>
          {showCollapsed ? (
            <motion.button
              key="collapsed-bar"
              type="button"
              onClick={expand}
              initial={{ opacity: 0, y: 10, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.985 }}
              whileHover={{ y: -1 }}
              whileTap={press}
              transition={spring.gentle}
              className="card-specular flex min-h-12 w-full items-center justify-between gap-3 rounded-[14px] border border-edge bg-surface-raised px-4 text-left text-callout font-medium text-ink transition-colors duration-short hover:border-ink-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <span className="inline-flex items-center gap-2.5 text-ink-muted">
                <ArrowUp aria-hidden className="size-4" weight="bold" />
                Ask a follow-up
              </span>
              <span
                aria-hidden
                className="grid size-8 place-items-center rounded-[8px] bg-accent-fill text-on-accent"
              >
                <ArrowUp className="size-4" weight="bold" />
              </span>
            </motion.button>
          ) : (
            <motion.div
              key="expanded-bar"
              initial={dock === "docked" ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={spring.gentle}
              className="flex flex-col gap-1.5"
            >
              <AnimatePresence initial={false}>
                {dock === "docked" && (status || busy) && (
                  <motion.p
                    key="composer-status"
                    role="status"
                    aria-live="polite"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -2 }}
                    transition={{ duration: 0.16 }}
                    className="h-5 px-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-subtle"
                  >
                    {status}
                  </motion.p>
                )}
              </AnimatePresence>

              <form
                onSubmit={handleForm}
                aria-busy={busy}
                className="card-specular group/composer relative flex items-end gap-1.5 rounded-[14px] border border-edge bg-surface-raised p-1.5 transition-[border-color,box-shadow] duration-short ease-ui focus-within:border-accent focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent)_14%,transparent)]"
              >
                <label htmlFor="intent" className="sr-only">
                  Describe what you need to compare
                </label>

                {whatIfAvailable && onWhatIf && (
                  <motion.button
                    type="button"
                    onClick={onWhatIf}
                    aria-label="Open what-if controls"
                    title="What if"
                    whileTap={press}
                    transition={spring.snappy}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-[9px] text-ink-muted transition-colors duration-short hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    <SlidersHorizontal aria-hidden className="size-4" />
                  </motion.button>
                )}

                <textarea
                  ref={fieldRef}
                  id="intent"
                  rows={1}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    compact ? "Medical aid, car or loan…" : "Medical aid, car cover or a loan…"
                  }
                  autoComplete="off"
                  enterKeyHint="send"
                  className="composer-field max-h-32 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-field leading-relaxed text-ink outline-none placeholder:text-ink-subtle"
                />

                <AnimatePresence mode="popLayout" initial={false}>
                  {busy ? (
                    <motion.button
                      key="stop-btn"
                      type="button"
                      onClick={onStop}
                      aria-label="Stop this comparison"
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      whileTap={onStop ? press : undefined}
                      transition={spring.snappy}
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-[9px] bg-ink text-canvas transition-opacity duration-short hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      <Stop aria-hidden className="size-3.5" weight="fill" />
                    </motion.button>
                  ) : (
                    <motion.button
                      key="send-btn"
                      type="submit"
                      disabled={!value.trim()}
                      aria-label="Send request"
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.85 }}
                      whileTap={value.trim() ? press : undefined}
                      transition={spring.snappy}
                      className={`inline-flex size-11 shrink-0 items-center justify-center rounded-[9px] transition-[background-color,color,transform] duration-short ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                        value.trim()
                          ? "bg-accent-fill text-on-accent shadow-rest hover:brightness-110"
                          : "bg-muted text-ink-subtle"
                      }`}
                    >
                      <ArrowUp aria-hidden className="size-4" weight="bold" />
                    </motion.button>
                  )}
                </AnimatePresence>
              </form>

              <p className="px-1 text-caption leading-relaxed text-ink-subtle">
                Indicative 2025 rates · underwriting and NCA checks apply
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
