"use client";

import { useRef, useState } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import { motion, useReducedMotion } from "motion/react";

const CTA_SUGGESTIONS = [
  {
    label: "Medical aid",
    prompt: "Compare medical aid for a family of four. Budget R4 000 a month.",
  },
  {
    label: "Car cover",
    prompt: "Compare car insurance for a R380 000 car in Cape Town. I am 31.",
  },
];

const HERO_SUGGESTIONS = [
  {
    label: "Medical aid for two kids",
    prompt: "Compare medical aid for a 40-year-old with two children. Budget R3 500 a month.",
  },
  {
    label: "A R380 000 car",
    prompt: "Compare car insurance for a R380 000 car in Cape Town. I am 31.",
  },
  {
    label: "R50 000 over 36 months",
    prompt: "Compare a R50 000 personal loan over 36 months. What is the real cost?",
  },
];

export function PromptLauncher({
  variant = "hero",
  className = "",
}: {
  variant?: "hero" | "cta";
  className?: string;
}) {
  const field = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const reduce = useReducedMotion();
  const suggestions = variant === "cta" ? CTA_SUGGESTIONS : HERO_SUGGESTIONS;
  const placeholder =
    variant === "cta"
      ? "What should we price?"
      : "Medical aid, car or loan";

  return (
    <div className={"w-full " + className}>
      <motion.form
        action="/quote"
        method="get"
        animate={reduce ? undefined : { scale: focused ? 1.006 : 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
        className="group relative rounded-[1.65rem] border border-line-strong/80 bg-surface p-2 shadow-[0_1px_0_rgb(255_255_255/0.9)_inset,0_24px_70px_-36px_rgb(22_21_15/0.3)] transition-[border-color,box-shadow] duration-300 has-focus:border-accent/45 has-focus:shadow-[0_1px_0_rgb(255_255_255/0.9)_inset,0_0_0_4px_rgb(28_92_255/0.09),0_28px_80px_-36px_rgb(28_92_255/0.32)]"
      >
        <div className="flex items-center gap-1.5">
          <label htmlFor={variant + "-prompt"} className="sr-only">
            What do you need to compare?
          </label>
          <input
            ref={field}
            id={variant + "-prompt"}
            name="q"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            placeholder={placeholder}
            autoComplete="off"
            enterKeyHint="send"
            maxLength={600}
            className="composer-field min-h-14 min-w-0 flex-1 bg-transparent px-2 text-field text-ink outline-none placeholder:text-ink-muted/80 sm:px-3"
          />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.9 }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            aria-label="Start a comparison"
            className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-on-accent shadow-[0_6px_18px_-10px_rgb(22_21_15/0.45)] transition-colors duration-200 hover:bg-accent-deep active:bg-accent-deep"
          >
            <ArrowUpRight aria-hidden className="size-5" weight="bold" />
          </motion.button>
        </div>

        <div className="relative mt-1.5">
          <div className="flex items-center gap-2 overflow-x-auto px-1 pb-1 pt-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mt-2 sm:border-t sm:border-line/80 sm:px-2.5 sm:pt-3">
            <span className="eyebrow shrink-0 pr-0.5 text-ink-muted">Try</span>
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.label}
                type="button"
                onClick={() => {
                  setValue(suggestion.prompt);
                  field.current?.focus();
                }}
                className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-line bg-canvas/70 px-3.5 py-2 text-caption font-medium text-ink-muted transition-[background-color,border-color,color,transform] duration-200 hover:-translate-y-px hover:border-ink/20 hover:bg-surface hover:text-ink active:translate-y-0"
              >
                {suggestion.label}
              </button>
            ))}
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-surface to-transparent sm:hidden"
          />
        </div>
      </motion.form>

      <p
        className={
          "mt-3.5 flex flex-col items-center gap-y-0.5 text-[0.8rem] sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-2.5 sm:gap-y-1 " +
          (variant === "cta" ? "text-white/90" : "text-ink-muted")
        }
      >
        <span className="after:ml-2 after:content-['·'] max-sm:after:hidden">Free to compare</span>
        <span className="after:ml-2 after:content-['·'] max-sm:after:hidden">2025 indicative rates</span>
        <span>One callback, only if you ask</span>
      </p>
    </div>
  );
}
