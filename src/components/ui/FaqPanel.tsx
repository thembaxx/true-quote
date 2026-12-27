"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { cn } from "@/lib/utils";

export interface FaqPanelItem {
  value: string;
  question: ReactNode;
  answer: ReactNode;
}

/**
 * One answer open at a time. Keep focus on the question and render the answer immediately.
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
    let next: number | undefined;
    if (event.key === "ArrowDown") next = (current + 1) % items.length;
    else if (event.key === "ArrowUp") next = (current - 1 + items.length) % items.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    triggerRefs.current[next]?.focus();
  };

  return (
    <div role="list" className={cn("relative", className)} onKeyDown={onKeyDown}>
      {items.map((item, index) => {
        const active = activeValue === item.value;
        const questionId = `${panelId}-question-${index}`;
        const answerId = `${panelId}-answer-${index}`;
        return (
          <div
            key={item.value}
            className={cn("relative rounded-row", active && "bg-inset")}
            role="listitem"
          >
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
                    "size-4 shrink-0 text-ink-muted transition-transform duration-short ease-ui motion-reduce:transition-none",
                    active && "rotate-180",
                  )}
                />
              </button>
            </h3>

            {active && (
              <div
                key="answer"
                id={answerId}
                role="region"
                aria-labelledby={questionId}

                className="relative z-10 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:max-w-full [&_a]:items-center"
              >
                <div className="px-4 pb-5 sm:px-5">{item.answer}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
