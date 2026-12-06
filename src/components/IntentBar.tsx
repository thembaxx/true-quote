"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, SlidersHorizontal, Stop } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { press, spring } from "@/lib/motion";

export const STARTER_CHIPS = [
  { label: "Medical Aid", prompt: "Compare medical aid for a 34-year-old with two children. Budget R2 500 a month." },
  { label: "Car Insurance", prompt: "Compare car insurance for a 30-year-old with a R350 000 car. Budget R900 a month." },
  { label: "Personal Credit", prompt: "Compare personal loans for R50 000 over 36 months." },
  { label: "Scheme vs. Scheme", prompt: "Scheme vs. scheme: compare medical aid plans for a 40-year-old with one child." },
] as const;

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
 * flight the send button becomes a stop control, because a spinner is not an
 * action.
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
  // A docked composer is a follow-up, not the page's first question. Start it
  // as a quiet bar so the first comparison card can meet the reader above it.
  const [collapsed, setCollapsed] = useState(dock === "docked");
  const [compactOpen, setCompactOpen] = useState(false);
  const compact = useSyncExternalStore(subscribeCompact, getCompact, () => false);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  // Grow with the sentence, up to four lines, then scroll inside the field.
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

  // Reading a long result should leave more of the screen to the answer. The
  // docked bar collapses on a downward scroll and returns on an upward one.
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

  // On a 320px phone the full composer would cover the section control and the
  // first card. Start collapsed there, with the same one-tap return.
  const showCollapsed = dock === "docked" && !busy && (collapsed || (compact && !compactOpen));

  const status = busy
    ? streaming
      ? "Comparing live"
      : "Checking rate tables"
    : value.trim()
      ? "Enter to send · Shift + Enter for a new line"
      : "";

  const shell = dock === "docked" ? "flex flex-col gap-1" : "flex flex-col gap-2";
  const width = dock === "docked" ? "w-full" : "mx-auto w-full max-w-[52rem]";

  if (showCollapsed) {
    return (
      <div className={shell}>
        <div className={width}>
          <motion.button
            type="button"
            onClick={expand}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={spring.gentle}
            className="flex min-h-12 w-full items-center justify-between gap-3 rounded-control border border-edge bg-surface-raised px-4 text-left text-callout font-medium text-ink shadow-rest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className="inline-flex items-center gap-2 text-ink-muted">
              <ArrowUp aria-hidden className="size-4" weight="bold" />
              Ask a follow-up
            </span>
            <span aria-hidden className="grid size-8 place-items-center rounded-[3px] bg-accent-fill text-on-accent">
              <ArrowUp className="size-4" weight="bold" />
            </span>
          </motion.button>
        </div>
      </div>
    );
  }

  return (
    <div className={shell}>
      <div className={`${width} flex flex-col gap-1`}>
        {dock === "docked" && (status || busy) && (
          <p
            role="status"
            aria-live="polite"
            className="h-5 px-1 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-subtle"
          >
            {status}
          </p>
        )}

        <form
          onSubmit={handleForm}
          aria-busy={busy}
          className="group/composer relative flex items-end gap-1 rounded-control border border-edge bg-surface-raised p-1.5 transition-[border-color,box-shadow] duration-short ease-ui focus-within:border-accent focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-accent)_14%,transparent)]"
        >
          <label htmlFor="intent" className="sr-only">
            Describe what you need to compare
          </label>

          {whatIfAvailable && onWhatIf && (
            <button
              type="button"
              onClick={onWhatIf}
              aria-label="Open what-if controls"
              title="What if"
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-[3px] text-ink-muted transition-colors duration-short hover:bg-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <SlidersHorizontal aria-hidden className="size-4" />
            </button>
          )}

          <textarea
            ref={fieldRef}
            id="intent"
            rows={1}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={compact ? "Medical aid, car or loan…" : "Medical aid, car cover or a loan…"}
            autoComplete="off"
            enterKeyHint="send"
            className="composer-field max-h-32 min-h-11 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-field leading-relaxed text-ink outline-none placeholder:text-ink-subtle"
          />

          {busy ? (
            <motion.button
              type="button"
              onClick={onStop}
              aria-label="Stop this comparison"
              whileTap={onStop ? press : undefined}
              transition={spring.snappy}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-[3px] bg-ink text-canvas transition-opacity duration-short hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <Stop aria-hidden className="size-3.5" weight="fill" />
            </motion.button>
          ) : (
            <motion.button
              type="submit"
              disabled={!value.trim()}
              aria-label="Send request"
              whileTap={value.trim() ? press : undefined}
              transition={spring.snappy}
              className={`inline-flex size-11 shrink-0 items-center justify-center rounded-[3px] transition-[background-color,color] duration-short ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                value.trim()
                  ? "bg-accent-fill text-on-accent hover:brightness-110"
                  : "bg-muted text-ink-subtle"
              }`}
            >
              <ArrowUp aria-hidden className="size-4" weight="bold" />
            </motion.button>
          )}
        </form>

        <p
          className={
            "px-1 text-caption leading-relaxed text-ink-subtle" +
            (dock === "docked" ? " hidden sm:block" : "")
          }
        >
          {dock === "docked"
            ? "Indicative 2025 rate tables · final terms need underwriting"
            : "One sentence is enough. Final terms need underwriting; credit needs an NCA affordability assessment."}
        </p>
      </div>
    </div>
  );
}
