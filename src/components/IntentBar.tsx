"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowUp, CircleNotch } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";

export const STARTER_CHIPS = [
  { label: "Medical Aid", prompt: "Compare medical aid for a 34-year-old with two children. Budget R2 500 a month." },
  { label: "Car Insurance", prompt: "Compare car insurance for a 30-year-old with a R350 000 car. Budget R900 a month." },
  { label: "Personal Credit", prompt: "Compare personal loans for R50 000 over 36 months." },
  { label: "Scheme vs. Scheme", prompt: "Scheme vs. scheme: compare medical aid plans for a 40-year-old with one child." },
] as const;

const PRESS = { scale: 0.9 } as const;
const MAX_FIELD_HEIGHT = 128;

export function IntentBar({
  busy,
  streaming,
  showStarters,
  onSubmit,
}: {
  busy: boolean;
  streaming: boolean;
  showStarters: boolean;
  onSubmit: (text: string) => void;
}) {
  const [value, setValue] = useState("");
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  // Grow with the sentence, up to four lines, then scroll inside the field.
  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    // An empty field keeps its single-row height; the placeholder must not size the box.
    if (!value) {
      field.style.height = "";
      return;
    }
    field.style.height = "auto";
    field.style.height = `${Math.min(field.scrollHeight, MAX_FIELD_HEIGHT)}px`;
  }, [value]);

  const submit = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    onSubmit(trimmed);
    setValue("");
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

  const canSend = value.trim().length > 0 && !busy;

  return (
    <div className="flex flex-col gap-2.5">
      <form
        onSubmit={handleForm}
        aria-busy={busy}
        className="group/composer relative flex items-end gap-1.5 rounded-card border border-line bg-surface p-1.5 shadow-card transition-[border-color,box-shadow] duration-200 ease-ui focus-within:border-accent/55 focus-within:shadow-[0_0_0_3px_rgb(14_91_66/0.07),0_14px_30px_-28px_rgb(23_22_15/0.45)]"
      >
        <label htmlFor="intent" className="sr-only">
          Describe what you need to compare
        </label>
        <textarea
          ref={fieldRef}
          id="intent"
          rows={1}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="e.g. Medical aid for my family"
          autoComplete="off"
          enterKeyHint="send"
          className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-2.5 py-2.5 text-field leading-relaxed text-ink outline-none placeholder:text-ink-subtle/90"
        />
        <motion.button
          type="submit"
          disabled={busy || !value.trim()}
          aria-label={busy ? "Comparing" : "Send request"}
          whileTap={busy ? undefined : PRESS}
          transition={{ type: "spring", stiffness: 420, damping: 28, mass: 0.45 }}
          className={`inline-flex size-11 shrink-0 items-center justify-center rounded-control transition-[background-color,color,opacity] duration-150 ease-ui focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            busy
              ? "cursor-progress bg-accent/90 text-on-accent"
              : canSend
                ? "bg-accent text-on-accent hover:bg-accent/90"
                : "bg-muted text-ink-subtle"
          }`}
        >
          <span className="relative grid size-5 place-items-center" aria-hidden>
            <motion.span
              animate={{ opacity: busy ? 0 : 1, scale: busy ? 0.5 : 1, y: busy ? -5 : 0 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="absolute"
            >
              <ArrowUp className="size-5" weight="bold" />
            </motion.span>
            <motion.span
              animate={
                busy
                  ? { opacity: 1, scale: 1, rotate: 360 }
                  : { opacity: 0, scale: 0.5, rotate: 0 }
              }
              transition={
                busy
                  ? { rotate: { duration: 0.9, ease: "linear", repeat: Infinity }, opacity: { duration: 0.16 } }
                  : { duration: 0.16, ease: "easeOut" }
              }
              className="absolute"
            >
              <CircleNotch className="size-5" weight="bold" />
            </motion.span>
          </span>
        </motion.button>
      </form>

      <div
        role="status"
        aria-live="polite"
        className="flex min-h-0 items-center gap-2 text-caption text-ink-muted sm:min-h-5"
      >
        <AnimatePresence mode="wait" initial={false}>
          {streaming ? (
            <motion.span
              key="streaming"
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.16 }}
              className="flex items-center gap-2"
            >
              <span className="relative flex size-2" aria-hidden>
                <span className="absolute inline-flex size-full rounded-full bg-accent opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex size-2 rounded-full bg-accent" />
              </span>
              Comparing live. Results appear as they arrive.
            </motion.span>
          ) : busy ? (
            <motion.span
              key="checking"
              initial={{ opacity: 0, y: 3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.16 }}
              className="flex items-center gap-2"
            >
              <span className="size-1.5 rounded-full bg-accent/70" aria-hidden />
              Checking rate tables
            </motion.span>
          ) : (
            <motion.span
              key="hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="hidden items-center gap-1.5 sm:flex"
            >
              <span className="size-1.5 rounded-full bg-accent/50" aria-hidden />
              Enter to compare
              <span className="mx-0.5 text-ink-subtle/60" aria-hidden>·</span>
              Shift + Enter for a new line
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence initial={false}>
        {showStarters && (
          <motion.div
            key="starters"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
            className="overflow-hidden"
          >
            <div className="mask-fade-x -mx-4 flex snap-x snap-mandatory scroll-pl-4 gap-2 overflow-x-auto px-4 pt-0.5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
              {STARTER_CHIPS.map((chip) => (
                <motion.button
                  key={chip.label}
                  type="button"
                  disabled={busy}
                  onClick={() => submit(chip.prompt)}
                  whileTap={PRESS}
                  className="eyebrow min-h-10 shrink-0 snap-start rounded-control border border-line bg-surface/70 px-3.5 py-2 text-ink transition-[background-color,border-color,color,scale] duration-150 ease-ui hover:border-accent/40 hover:bg-accent-soft/50 hover:text-accent disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-accent"
                >
                  {chip.label}
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
