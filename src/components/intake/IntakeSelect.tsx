"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { duration, ease } from "@/lib/motion";

/**
 * SpringSelect, adapted: one trigger and a small listbox popover. Native
 * semantics stay ours to keep (listbox roles, roving focus, Escape returns to
 * the trigger), and the motion is a short scale-and-fade that becomes a plain
 * fade under reduced motion.
 */
export function IntakeSelect({
  label,
  options,
  value,
  onChange,
  placeholder,
  describedBy,
  invalid = false,
}: {
  label: string;
  options: readonly string[];
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  placeholder: string;
  describedBy?: string;
  invalid?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // Height cap for the chosen side's usable space (see openList); the
  // listbox scrolls internally beyond it.
  const [listMaxH, setListMaxH] = useState<number | undefined>(undefined);
  // On a phone the card often sits near the bottom of the screen, so the list
  // opens upwards when below the field would run off the viewport (the same
  // rule as the calendar in IntakeDate).
  const [dropUp, setDropUp] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const reduce = useReducedMotion();
  const listId = useId();

  const focusOption = (index: number) => {
    const safe = Math.max(0, Math.min(options.length - 1, index));
    optionRefs.current[safe]?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const selected = value ? options.indexOf(value) : 0;
    const frame = window.requestAnimationFrame(() => {
      const safe = Math.max(0, Math.min(options.length - 1, selected >= 0 ? selected : 0));
      optionRefs.current[safe]?.focus();
    });
    const onPointerDown = (event: PointerEvent) => {
      if (!triggerRef.current?.parentElement?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, options, value]);

  const openList = () => {
    const LIST_HEIGHT = 280;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      // Same bounds as the calendar popover (IntakeDate): the sticky desk
      // header and dock occlude the extremes, and the first
      // overflow-hidden ancestor (the deck slot) clips the list at its top
      // edge, so usable space ends where those begin.
      const headerRect = document.querySelector("header.sticky")?.getBoundingClientRect();
      let safeTop = headerRect && headerRect.top < rect.top ? Math.max(0, headerRect.bottom) : 0;
      for (let node = triggerRef.current?.parentElement; node; node = node.parentElement) {
        const overflow = getComputedStyle(node).overflowY;
        if (overflow === "hidden" || overflow === "clip") {
          safeTop = Math.max(safeTop, node.getBoundingClientRect().top);
          break;
        }
      }
      const dockRect = document.querySelector('[data-material="chrome"]')?.getBoundingClientRect();
      const safeBottom =
        dockRect && dockRect.bottom > rect.bottom ? dockRect.top : window.innerHeight;
      const below = safeBottom - rect.bottom;
      const above = rect.top - safeTop;
      const up = below < LIST_HEIGHT && above > below;
      setDropUp(up);
      setListMaxH(Math.max(120, Math.min(256, (up ? above : below) - 14)));
    }
    setOpen(true);
  };

  const choose = (option: string) => {
    onChange(option);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onListKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const index = optionRefs.current.findIndex((element) => element === document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusOption(index + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusOption(index <= 0 ? options.length - 1 : index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusOption(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusOption(options.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const option = options[index];
      if (option !== undefined) choose(option);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === "Tab") {
      setOpen(false);
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      // Type-ahead: a letter jumps to the next option starting with it, so
      // "K" lands on KwaZulu-Natal without nine arrow presses.
      const query = event.key.toLowerCase();
      const start = index >= 0 ? index + 1 : 0;
      for (let offset = 0; offset < options.length; offset += 1) {
        const candidate = (start + offset) % options.length;
        if (options[candidate]?.toLowerCase().startsWith(query)) {
          focusOption(candidate);
          break;
        }
      }
    }
  };

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    } else if (
      !open &&
      (event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Enter" ||
        event.key === " ")
    ) {
      event.preventDefault();
      openList();
    }
  };

  return (
    <div className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-describedby={describedBy}
        data-invalid={invalid || undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onTriggerKeyDown}
        className="squircle flex min-h-field w-full items-center justify-between gap-3 rounded-input border border-edge bg-surface-raised px-3 text-left text-field text-ink transition-[color,border-color,scale] duration-short ease-ui active:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:hover:border-ink-subtle/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[invalid=true]:border-warn"
      >
        <span className={value ? "text-ink" : "text-ink-subtle"}>{value ?? placeholder}</span>
        <CaretDown
          aria-hidden
          className={
            "size-4 shrink-0 text-ink-subtle transition-transform duration-short ease-ui " +
            (open ? "rotate-180" : "")
          }
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listId}
            role="listbox"
            aria-label={label}
            tabIndex={-1}
            onKeyDown={onListKeyDown}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: dropUp ? 4 : -4, scale: 0.98 }}
            animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: dropUp ? 4 : -4, scale: 0.98 }}
            transition={{ duration: duration.micro, ease: ease.out }}
            style={{ maxHeight: listMaxH }}
            className={`squircle absolute z-30 max-h-64 w-full overflow-y-auto rounded-lg border border-line bg-surface-raised p-1 shadow-overlay ${
              dropUp ? "bottom-full mb-1.5 origin-bottom" : "top-full mt-1.5 origin-top"
            }`}
          >
            {options.map((option, index) => {
              const selected = option === value;
              return (
                <li key={option} role="none">
                  <div
                    ref={(element) => {
                      optionRefs.current[index] = element;
                    }}
                    role="option"
                    aria-selected={selected}
                    tabIndex={-1}
                    onClick={() => choose(option)}
                    className={
                      "flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-xs px-3 text-left text-callout transition-colors duration-micro ease-ui " +
                      (selected
                        ? "bg-accent-soft text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                        : "text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:bg-muted focus-visible:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent")
                    }
                  >
                    {option}
                    {selected && <Check aria-hidden className="size-4 text-accent" weight="bold" />}
                  </div>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
