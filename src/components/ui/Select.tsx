"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { duration, ease } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

const normalize = (options: readonly (SelectOption | string)[]): SelectOption[] =>
  options.map((option) => (typeof option === "string" ? { value: option, label: option } : option));

/** Focus the nearest enabled row from `start`, wrapping in `direction`. */
function focusEnabled(
  nodes: Array<HTMLDivElement | null>,
  start: number,
  direction: 1 | -1 = 1,
) {
  if (!nodes.length) return;
  let index = ((start % nodes.length) + nodes.length) % nodes.length;
  for (let tries = 0; tries < nodes.length; tries += 1) {
    const node = nodes[index];
    if (node && node.getAttribute("aria-disabled") !== "true") {
      node.focus();
      return;
    }
    index = (index + direction + nodes.length) % nodes.length;
  }
}

/**
 * The desk's one select: a trigger and a small listbox popover. Native
 * semantics stay ours to keep (listbox roles, roving focus, type-ahead,
 * Escape returns to the trigger), and the motion is a short scale-and-fade
 * that becomes a plain fade under reduced motion.
 *
 * Promoted from intake/IntakeSelect so every select in the app shares one
 * control instead of 23 native selects with drifting class recipes. The
 * list opens upwards when below the field would run off the viewport.
 */
export function Select({
  label,
  options,
  value,
  onChange,
  placeholder = "Choose",
  describedBy,
  invalid = false,
  disabled = false,
  className = "",
}: {
  label: string;
  options: readonly (SelectOption | string)[];
  value: string | undefined;
  onChange: (value: string) => void;
  placeholder?: string;
  describedBy?: string;
  invalid?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  // Height cap for the chosen side's usable space (see openList); the
  // listbox scrolls internally beyond it.
  const [listMaxH, setListMaxH] = useState<number | undefined>(undefined);
  // On a phone the card often sits near the bottom of the screen, so the list
  // opens upwards when below the field would run off the viewport.
  const [dropUp, setDropUp] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const reduce = useReducedMotion();
  const listId = useId();
  const items = normalize(options);
  const selected = items.find((option) => option.value === value);
  // The index to focus when the list opens, computed in the handler so the
  // open effect stays keyed on `open` alone (options are often inline
  // literals, and re-focusing on every render would fight arrow keys).
  const pendingFocus = useRef(0);

  const focusOption = (index: number, direction: 1 | -1 = 1) =>
    focusEnabled(optionRefs.current, index, direction);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      focusEnabled(optionRefs.current, pendingFocus.current);
    });
    const onPointerDown = (event: PointerEvent) => {
      if (!triggerRef.current?.parentElement?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  const openList = () => {
    const LIST_HEIGHT = 280;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      // Same bounds as the calendar popover (IntakeDate): the sticky desk
      // header and dock occlude the extremes, and the first
      // overflow-hidden ancestor (the deck slot) clips the list at its top
      // edge, so usable space ends where those begin.
      const headerRect = document.querySelector("header.sticky")?.getBoundingClientRect();
      const safeTop = headerRect && headerRect.top < rect.top ? Math.max(0, headerRect.bottom) : 0;
      let clippedTop = safeTop;
      for (let node = triggerRef.current?.parentElement; node; node = node.parentElement) {
        const overflow = getComputedStyle(node).overflowY;
        if (overflow === "hidden" || overflow === "clip") {
          clippedTop = Math.max(clippedTop, node.getBoundingClientRect().top);
          break;
        }
      }
      const dockRect = document.querySelector('[data-material="chrome"]')?.getBoundingClientRect();
      const safeBottom =
        dockRect && dockRect.bottom > rect.bottom ? dockRect.top : window.innerHeight;
      const below = safeBottom - rect.bottom;
      const above = rect.top - clippedTop;
      const up = below < LIST_HEIGHT && above > below;
      setDropUp(up);
      setListMaxH(Math.max(120, Math.min(256, (up ? above : below) - 14)));
    }
    const selectedIndex = value ? items.findIndex((option) => option.value === value) : 0;
    pendingFocus.current = selectedIndex >= 0 ? selectedIndex : 0;
    setOpen(true);
  };

  const choose = (option: SelectOption) => {
    if (option.disabled) return;
    onChange(option.value);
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
      focusOption(index <= 0 ? items.length - 1 : index - 1, -1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusOption(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusOption(items.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const option = items[index];
      if (option) choose(option);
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
      for (let offset = 0; offset < items.length; offset += 1) {
        const candidate = (start + offset) % items.length;
        const option = items[candidate];
        if (!option?.disabled && option.label.toLowerCase().startsWith(query)) {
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
      !disabled &&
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
    <div className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-describedby={describedBy}
        data-invalid={invalid || undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onTriggerKeyDown}
        className="flex min-h-field w-full items-center justify-between gap-3 rounded-input border border-edge bg-surface-2 px-3 text-left text-field text-ink transition-[color,border-color,scale] duration-short ease-ui active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 [@media(hover:hover)_and_(pointer:fine)]:hover:border-ink-subtle/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[invalid=true]:border-warn"
      >
        <span className={cn("truncate", selected ? "text-ink" : "text-ink-subtle")}>
          {selected?.label ?? placeholder}
        </span>
        <CaretDown
          aria-hidden
          className={cn(
            "size-4 shrink-0 text-ink-subtle transition-transform duration-short ease-ui",
            open && "rotate-180",
          )}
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
            className={cn(
              "absolute z-30 max-h-64 w-full overflow-y-auto overscroll-contain rounded-lg border border-line bg-surface-2 p-1 shadow-overlay",
              dropUp ? "bottom-full mb-1.5 origin-bottom" : "top-full mt-1.5 origin-top",
            )}
          >
            {items.map((option, index) => {
              const isSelected = option.value === value;
              return (
                <li key={option.value} role="none">
                  <div
                    ref={(element) => {
                      optionRefs.current[index] = element;
                    }}
                    role="option"
                    aria-selected={isSelected}
                    aria-disabled={option.disabled || undefined}
                    tabIndex={-1}
                    onClick={() => choose(option)}
                    className={cn(
                      "flex min-h-11 w-full items-center justify-between gap-3 rounded-xs px-3 text-left text-callout transition-colors duration-micro ease-ui",
                      option.disabled
                        ? "cursor-not-allowed text-ink-subtle opacity-60"
                        : isSelected
                          ? "cursor-pointer bg-accent-soft text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                          : "cursor-pointer text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:bg-muted focus-visible:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
                    )}
                  >
                    {option.label}
                    {isSelected && <Check aria-hidden className="size-4 text-accent" weight="bold" />}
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
