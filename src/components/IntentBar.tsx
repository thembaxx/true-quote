"use client";

import { useState, type FormEvent } from "react";
import { ArrowUp } from "@phosphor-icons/react";
import { motion } from "motion/react";

export const STARTER_CHIPS = [
  { label: "Medical Aid", prompt: "Compare medical aid for a 34-year-old with two children. Budget R2 500 a month." },
  { label: "Car Insurance", prompt: "Compare car insurance for a 30-year-old with a R350 000 car. Budget R900 a month." },
  { label: "Personal Credit", prompt: "Compare personal loans for R50 000 over 36 months." },
  { label: "Scheme vs. Scheme", prompt: "Scheme vs. scheme: compare medical aid plans for a 40-year-old with one child." },
] as const;

const PRESS = { scale: 0.96 };

export function IntentBar({
  busy,
  streaming,
  onSubmit,
}: {
  busy: boolean;
  streaming: boolean;
  onSubmit: (text: string) => void;
}) {
  const [value, setValue] = useState("");

  const submit = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    onSubmit(trimmed);
    setValue("");
  };

  const handleForm = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    submit(value);
  };

  return (
    <div className="flex flex-col gap-3">
      <form
        onSubmit={handleForm}
        className="flex items-center gap-1.5 rounded-lg border border-line bg-surface p-1.5 transition-colors focus-within:border-accent focus-within:shadow-card"
      >
        <label htmlFor="intent" className="sr-only">
          Describe what you need to compare
        </label>
        <input
          id="intent"
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="e.g. Cheapest medical aid for me and two kids"
          autoComplete="off"
          className="min-h-11 flex-1 bg-transparent px-2 text-field text-ink placeholder:text-ink-subtle focus:outline-none"
        />
        <motion.button
          type="submit"
          disabled={busy || !value.trim()}
          aria-label="Send request"
          whileTap={PRESS}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg bg-accent text-on-accent transition-[transform,background-color] duration-150 ease-ui enabled:hover:bg-accent/90 enabled:active:scale-[0.96] disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <ArrowUp className="size-5" aria-hidden />
        </motion.button>
      </form>

      {busy && (
        <div aria-hidden className="relative -mt-1 h-0.5 overflow-hidden rounded-full bg-line">
          <motion.span
            className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-accent"
            animate={{ x: ["0%", "300%"] }}
            transition={{ duration: 1.2, ease: "easeInOut", repeat: Infinity }}
          />
        </div>
      )}

      <div role="status" aria-live="polite" className="flex min-h-5 items-center gap-2 text-caption text-ink-muted">
        {streaming ? (
          <>
            <span className="relative flex size-2" aria-hidden>
              <span className="absolute inline-flex size-full motion-safe:animate-ping rounded-full bg-accent opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-accent" />
            </span>
            Comparing live. Results appear as they arrive.
          </>
        ) : busy ? (
          "Checking rate tables"
        ) : null}
      </div>

      <div className="-mx-4 flex snap-x snap-mandatory scroll-pl-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
        {STARTER_CHIPS.map((chip) => (
          <motion.button
            key={chip.label}
            type="button"
            disabled={busy}
            onClick={() => submit(chip.prompt)}
            whileTap={PRESS}
            className="min-h-11 shrink-0 snap-start rounded-lg border border-transparent bg-muted px-4 text-control text-ink transition-colors duration-150 ease-ui hover:bg-accent/10 hover:text-accent disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-accent"
          >
            {chip.label}
          </motion.button>
        ))}
      </div>
    </div>
  );
}
