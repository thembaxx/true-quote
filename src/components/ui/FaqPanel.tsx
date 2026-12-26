"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface FaqPanelItem {
  value: string;
  question: ReactNode;
  answer: ReactNode;
}

const MOVE_EASE = [0.64, 0, 0.2, 1] as [number, number, number, number];
const SHOW_EASE = [0.23, 1, 0.32, 1] as [number, number, number, number];

/**
 * One answer open at a time. The highlight travels between questions and the
 * open answer expands in place; a second choice mid-move retargets instead of
 * restarting. Up and Down move between questions, Home and End jump.
 */
export function FaqPanel({
  items,
  defaultValue,
  onValueChange,
  className = "",
}: {
  items: readonly FaqPanelItem[];
  /** The question open at first; `null` starts with every answer closed. */
  defaultValue?: string | null;
  /** Reports the open question, or `null` when the open one is closed. */
  onValueChange?: (value: string | null) => void;
  className?: string;
}) {
  const panelId = useId().replaceAll(":", "-");
  const reduce = useReducedMotion() ?? false;
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const changeRef = useRef(onValueChange);
  useEffect(() => {
    changeRef.current = onValueChange;
  }, [onValueChange]);
  const [initial] = useState(() =>
    defaultValue === undefined ? (items[0]?.value ?? null) : defaultValue,
  );
  const [open, setOpen] = useState<string | null>(() =>
    initial !== null && items.some((item) => item.value === initial) ? initial : null,
  );
  const [keyboardModality, setKeyboardModality] = useState(false);

  if (items.length === 0) return null;

  // A changed set of questions keeps the open answer while it is still
  // present, otherwise falls back to the initial question.
  const activeValue =
    open === null
      ? null
      : items.some((item) => item.value === open)
        ? open
        : initial !== null && items.some((item) => item.value === initial)
          ? initial
          : null;

  const select = (value: string) => {
    const next = activeValue === value ? null : value;
    setOpen(next);
    changeRef.current?.(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const current = triggerRefs.current.findIndex((button) => button === target);
    if (current < 0) return;
    if (event.key === "Enter" && event.repeat) {
      event.preventDefault();
      return;
    }
    if (
      event.key === "Enter" ||
      event.key === " " ||
      event.key === "ArrowDown" ||
      event.key === "ArrowUp" ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      setKeyboardModality(true);
    }
    let next: number | undefined;
    if (event.key === "ArrowDown") next = (current + 1) % items.length;
    else if (event.key === "ArrowUp") next = (current - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    triggerRefs.current[next]?.focus();
  };

  const transition = reduce
    ? { duration: 0.15, ease: SHOW_EASE }
    : { duration: keyboardModality ? 0 : 0.3, ease: MOVE_EASE };
  const answerTransition = reduce
    ? { duration: 0.15, ease: SHOW_EASE }
    : { duration: keyboardModality ? 0 : 0.3, ease: MOVE_EASE };

  return (
    <div
      role="list"
      className={cn("relative", className)}
      onKeyDown={onKeyDown}
      onPointerDownCapture={() => setKeyboardModality(false)}
    >
      {items.map((item, index) => {
        const active = activeValue === item.value;
        const questionId = `${panelId}-question-${index}`;
        const answerId = `${panelId}-answer-${index}`;
        return (
          <div key={item.value} className="relative" role="listitem">
            {active && (
              <motion.span
                layoutId={`${panelId}-panel`}
                aria-hidden
                className="pointer-events-none absolute inset-0 rounded-row bg-inset"
                transition={transition}
              />
            )}
            <h3 className="relative z-10">
              <button
                ref={(element) => {
                  triggerRefs.current[index] = element;
                }}
                id={questionId}
                type="button"
                aria-expanded={active}
                aria-controls={active ? answerId : undefined}
                onClick={() => select(item.value)}
                className={cn(
                  "flex min-h-14 w-full items-center justify-between gap-4 rounded-row px-4 py-4 text-left text-title-3 font-semibold text-ink transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-5",
                  !active && "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/60",
                )}
              >
                <span className="min-w-0 text-pretty wrap-anywhere">{item.question}</span>
                <CaretDown
                  aria-hidden
                  weight="bold"
                  className={cn(
                    "size-4 shrink-0 text-ink-muted transition-[rotate] duration-300 ease-[cubic-bezier(0.64,0,0.2,1)] motion-reduce:transition-none",
                    active && "rotate-180",
                  )}
                />
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {active && (
                <motion.div
                  key="answer"
                  id={answerId}
                  role="region"
                  aria-labelledby={questionId}
                  initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  animate={reduce ? { opacity: 1 } : { height: "auto", opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={answerTransition}
                  className="relative z-10 overflow-hidden"
                >
                  <div className="px-4 pb-5 sm:px-5">{item.answer}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
