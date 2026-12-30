"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { AnimatePresence, motion } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/primitives";
import { Sheet } from "./Sheet";
import { duration, ease, press, spring } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  /** Extra words that should match the search field without changing the visible label. */
  searchTerms?: string;
  /** Optional group heading; consecutive options with the same group share one heading. */
  group?: string;
}

const normalize = (options: readonly (SelectOption | string)[]): SelectOption[] =>
  options.map((option) => (typeof option === "string" ? { value: option, label: option } : option));

const LIST_HEIGHT = 280;
const GAP = 6;
const EDGE = 8;
const EDGE_GAP = 20;
const SLOP = 10;
const DRAG_OUT = 2;
const FADE_EASE = [0, 0, 0.58, 1] as [number, number, number, number];

type Placement = "aligned" | "down" | "up";
type Anchor = { placement: Placement; top: number; maxHeight: number };
type OpenVia = "pointer" | "touch" | "keyboard";

/** Focus the nearest enabled row from `start`, wrapping in `direction`. */
function focusEnabled(nodes: Array<HTMLDivElement | null>, start: number, direction: 1 | -1 = 1) {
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
 * Escape returns to the trigger).
 *
 * On a fine pointer the menu opens with the current option landing over the
 * trigger value, its label on the same left edge. A mouse press opens it, so
 * press-drag-release picks in one motion; a press that stays put leaves the
 * menu open. Touch and pen always open below, because a finger covers the
 * trigger. The menu fades in over 70ms and closes in one frame, so a pick
 * shows the new value at once. Keyboard opens skip the fade.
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
  showLabel = false,
  searchable = false,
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
  showLabel?: boolean;
  /** Show a search field above a long option list and filter as the person types. */
  searchable?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [openVia, setOpenVia] = useState<OpenVia>("keyboard");
  const [mobileSheet, setMobileSheet] = useState(false);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [query, setQuery] = useState("");
  const reduce = useAppReducedMotion();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const listId = useId();
  const triggerId = useId();
  const items = normalize(options);
  const selected = items.find((option) => option.value === value);
  const searchWords = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const visibleItems =
    searchable && searchWords.length
      ? items.filter((option) => {
          const terms = `${option.label} ${option.searchTerms ?? ""}`.toLowerCase();
          return searchWords.every((word) => terms.includes(word));
        })
      : items;
  const pendingFocus = useRef(0);
  const lastTriggerPressRef = useRef<string | null>(null);
  const pressingRef = useRef(false);
  const downRef = useRef({ x: 0, y: 0 });
  const travelRef = useRef(0);
  const tappedRef = useRef(-1);
  const pressedWithRef = useRef("mouse");
  const itemsRef = useRef(items);
  const chooseRef = useRef<(option: SelectOption) => void>(() => {});

  const closeList = useCallback(() => {
    setOpen(false);
    setAnchor(null);
    setQuery("");
    pressingRef.current = false;
    tappedRef.current = -1;
  }, []);

  const focusOption = (index: number, direction: 1 | -1 = 1) =>
    focusEnabled(optionRefs.current, index, direction);

  const choose = (option: SelectOption) => {
    if (option.disabled) return;
    onChange(option.value);
    closeList();
    if (!mobileSheet) triggerRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    itemsRef.current = visibleItems;
    chooseRef.current = choose;
  });

  const searchField = searchable ? (
    <div className="border-b border-line p-1">
      <input
        ref={searchRef}
        type="search"
        value={query}
        onChange={(event) => {
          optionRefs.current = [];
          setQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Escape") {
            event.preventDefault();
            closeList();
            triggerRef.current?.focus();
          } else if (event.key === "ArrowDown" && visibleItems.length > 0) {
            event.preventDefault();
            focusOption(0);
          } else if (event.key === "ArrowUp" && visibleItems.length > 0) {
            event.preventDefault();
            focusOption(visibleItems.length - 1, -1);
          } else if (event.key === "Enter") {
            event.preventDefault();
            const match = visibleItems.find((option) => !option.disabled);
            if (match) choose(match);
          }
        }}
        aria-label={`Search ${label.toLowerCase()}`}
        aria-controls={listId}
        autoComplete="off"
        placeholder="Type to search"
        className="min-h-11 w-full rounded-xs bg-inset px-3 text-callout text-ink outline-none placeholder:text-ink-muted focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
      />
    </div>
  ) : null;

  const openList = (via: OpenVia) => {
    setQuery("");
    const selectedIndex = value ? items.findIndex((option) => option.value === value) : 0;
    pendingFocus.current = selectedIndex >= 0 ? selectedIndex : 0;
    const isMobileTouch =
      via === "touch" &&
      typeof window !== "undefined" &&
      window.matchMedia?.("(max-width: 639.98px)")?.matches;
    setMobileSheet(Boolean(isMobileTouch));
    setOpenVia(via);
    setAnchor(null);
    setOpen(true);
  };

  const optionIndex = useCallback((option: HTMLElement) => {
    const menu = menuRef.current;
    if (!menu) return -1;
    return Array.from(menu.querySelectorAll<HTMLElement>('[role="option"]')).indexOf(option);
  }, []);

  // Place the menu after it mounts. Measuring the hidden list at full height
  // lets the aligned option's text land on the trigger value's center, while
  // the trigger and menu borders and paddings cancel out horizontally.
  useLayoutEffect(() => {
    if (!open || mobileSheet) return;
    if (anchor) return;
    const menu = menuRef.current;
    const trigger = triggerRef.current;
    const wrapper = wrapperRef.current;
    if (!menu || !trigger || !wrapper) return;

    const rect = trigger.getBoundingClientRect();
    const wrapperRect = wrapper.getBoundingClientRect();
    const fullHeight = menu.getBoundingClientRect().height;
    const headerRect = document.querySelector("header.sticky")?.getBoundingClientRect();
    const safeTop = headerRect && headerRect.top < rect.top ? Math.max(0, headerRect.bottom) : 0;
    let clippedTop = safeTop;
    for (let node: HTMLElement | null = wrapper; node; node = node.parentElement) {
      const overflow = getComputedStyle(node).overflowY;
      if (
        overflow === "hidden" ||
        overflow === "clip" ||
        overflow === "auto" ||
        overflow === "scroll"
      ) {
        clippedTop = Math.max(clippedTop, node.getBoundingClientRect().top);
        break;
      }
    }
    const dockRect = document.querySelector('[data-material="chrome"]')?.getBoundingClientRect();
    const safeBottom =
      dockRect && dockRect.bottom > rect.bottom ? dockRect.top : window.innerHeight;

    const selectedIndex = value ? visibleItems.findIndex((option) => option.value === value) : 0;
    const selectedOption = selectedIndex >= 0 ? optionRefs.current[selectedIndex] : null;
    let placement: Placement = "down";
    let top = rect.height + GAP;
    let maxHeight = Math.max(120, Math.min(256, safeBottom - rect.bottom - 14));

    if (openVia !== "touch" && selectedOption) {
      const viewTop = Math.max(clippedTop, EDGE);
      const viewBottom = Math.min(safeBottom, window.innerHeight - EDGE);
      const menuRect = menu.getBoundingClientRect();
      const optionRect = selectedOption.getBoundingClientRect();
      const optionCenter = optionRect.top - menuRect.top + optionRect.height / 2;
      const desiredTop = rect.top + rect.height / 2 - optionCenter;
      const nearEdge = rect.top < EDGE_GAP || window.innerHeight - rect.bottom < EDGE_GAP;
      if (
        !nearEdge &&
        fullHeight > 0 &&
        desiredTop >= viewTop &&
        desiredTop + fullHeight <= viewBottom
      ) {
        placement = "aligned";
        top = desiredTop - wrapperRect.top;
        maxHeight = fullHeight;
      }
    }

    if (placement !== "aligned") {
      const below = safeBottom - rect.bottom;
      const above = rect.top - clippedTop;
      const up = below < LIST_HEIGHT && above > below;
      placement = up ? "up" : "down";
      maxHeight = Math.max(120, Math.min(256, (up ? above : below) - 14));
      const renderedHeight = Math.min(fullHeight, maxHeight);
      top = up ? -(renderedHeight + GAP) : rect.height + GAP;
    }

    setAnchor({ placement, top, maxHeight });
  }, [open, openVia, anchor, items, value, mobileSheet, visibleItems]);

  // Focus as soon as the positioned list is visible. A deferred frame can
  // overwrite the first ArrowDown or leave Enter on the trigger. Keyboard
  // opens on a searchable list start in the filter field; pointer opens land
  // on the current option so arrows and Enter work straight away.
  useLayoutEffect(() => {
    if (!open || mobileSheet) return;
    if (searchable && openVia !== "pointer") {
      searchRef.current?.focus();
      return;
    }
    if (anchor) focusEnabled(optionRefs.current, pendingFocus.current);
  }, [open, anchor, mobileSheet, openVia, searchable]);

  // Close on outside presses, support press-drag-
  // release on a pointer, close once the trigger scrolls out of view, and
  // close when the page hides.
  useEffect(() => {
    if (!open || mobileSheet) return;
    const onPointerDown = (event: PointerEvent) => {
      pressedWithRef.current = event.pointerType;
      if (!wrapperRef.current?.contains(event.target as Node)) closeList();
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!pressingRef.current) return;
      travelRef.current = Math.max(
        travelRef.current,
        Math.hypot(event.clientX - downRef.current.x, event.clientY - downRef.current.y),
      );
    };
    const onPointerUp = (event: PointerEvent) => {
      window.setTimeout(() => {
        lastTriggerPressRef.current = null;
      }, 0);
      if (!pressingRef.current || event.pointerType !== "mouse") return;
      pressingRef.current = false;
      const target = event.target instanceof Element ? event.target : null;
      const option = target?.closest<HTMLElement>('[role="option"]');
      const menu = menuRef.current;
      if (option && menu?.contains(option)) {
        const index = optionIndex(option);
        if (index >= 0 && travelRef.current > SLOP) {
          const picked = itemsRef.current[index];
          if (picked) chooseRef.current(picked);
        }
        return;
      }
      const wrapper = wrapperRef.current;
      if (target && wrapper && !wrapper.contains(target) && travelRef.current > DRAG_OUT) {
        closeList();
      }
    };
    const onPointerCancel = () => {
      pressingRef.current = false;
    };
    const onScroll = (event: Event) => {
      const menu = menuRef.current;
      if (
        menu &&
        event.target instanceof Node &&
        (event.target === menu || menu.contains(event.target))
      ) {
        return;
      }
      const trigger = triggerRef.current;
      if (!trigger) return;
      // The list is positioned inside the trigger's wrapper, so it travels
      // with the trigger when the page scrolls: a small scroll (a browser
      // scrolling an option into view, a layout shift) must not close it.
      // Close once the trigger itself leaves the viewport, where the menu
      // and its focused option would be unreachable off-screen.
      const rect = trigger.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) closeList();
    };
    const onResize = () => closeList();
    const onVisibility = () => {
      if (document.hidden) closeList();
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("pointercancel", onPointerCancel);
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("pointercancel", onPointerCancel);
      document.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [open, mobileSheet, closeList, optionIndex]);

  const optionIndexFromTarget = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return -1;
    const option = target.closest<HTMLElement>('[role="option"]');
    return option ? optionIndex(option) : -1;
  };

  const onTriggerPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled) return;
    lastTriggerPressRef.current = event.pointerType;
    if (
      event.pointerType !== "mouse" ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    triggerRef.current?.focus({ preventScroll: true });
    if (open) {
      closeList();
      return;
    }
    pressingRef.current = true;
    downRef.current = { x: event.clientX, y: event.clientY };
    travelRef.current = 0;
    openList("pointer");
  };

  const onTriggerClick = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const press = lastTriggerPressRef.current;
    lastTriggerPressRef.current = null;
    if (press === "mouse") return;
    if (event.detail === 0) {
      if (open) closeList();
      else openList("keyboard");
      return;
    }
    if (open) closeList();
    else openList("touch");
  };

  const onListKeyDown = (event: ReactKeyboardEvent<HTMLUListElement>) => {
    if (event.target instanceof HTMLInputElement) return;
    const index = optionRefs.current.findIndex((element) => element === document.activeElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusOption(index + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusOption(index <= 0 ? visibleItems.length - 1 : index - 1, -1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusOption(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusOption(visibleItems.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const option = visibleItems[index];
      if (option) choose(option);
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeList();
      triggerRef.current?.focus();
    } else if (event.key === "Tab") {
      closeList();
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      // Type-ahead: a letter jumps to the next option starting with it, so
      // "K" lands on KwaZulu-Natal without nine arrow presses.
      const query = event.key.toLowerCase();
      const start = index >= 0 ? index + 1 : 0;
      for (let offset = 0; offset < visibleItems.length; offset += 1) {
        const candidate = (start + offset) % visibleItems.length;
        const option = visibleItems[candidate];
        if (!option?.disabled && option.label.toLowerCase().startsWith(query)) {
          focusOption(candidate);
          break;
        }
      }
    }
  };

  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      closeList();
    } else if (
      !open &&
      !disabled &&
      (event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Enter" ||
        event.key === " ")
    ) {
      event.preventDefault();
      openList("keyboard");
    }
  };

  const onListPointerDown = (event: ReactPointerEvent<HTMLUListElement>) => {
    if (event.target instanceof Element && event.target.closest("input")) return;
    if (event.target === event.currentTarget) {
      tappedRef.current = -1;
      return;
    }
    event.preventDefault();
    tappedRef.current = event.pointerType === "mouse" ? -1 : optionIndexFromTarget(event.target);
  };

  const onListPointerUp = (event: ReactPointerEvent<HTMLUListElement>) => {
    const index = optionIndexFromTarget(event.target);
    if (event.pointerType === "mouse") {
      if (event.button === 0 && !pressingRef.current && index >= 0) {
        const picked = visibleItems[index];
        if (picked) choose(picked);
      }
    } else if (index >= 0 && index === tappedRef.current) {
      const picked = items[index];
      if (picked) choose(picked);
    }
    tappedRef.current = -1;
  };

  const onListClick = (event: ReactMouseEvent<HTMLUListElement>) => {
    if (event.detail !== 0 && pressedWithRef.current === "mouse") return;
    const index = optionIndexFromTarget(event.target);
    if (index >= 0) {
      const picked = visibleItems[index];
      if (picked) choose(picked);
    }
  };

  return (
    <div
      ref={wrapperRef}
      className={cn("relative", showLabel && "flex flex-col gap-1", className)}
      onBlur={(event) => {
        // A touch picker moves focus into a portal. The sheet owns its dismissal.
        if (!mobileSheet && !wrapperRef.current?.contains(event.relatedTarget as Node | null))
          closeList();
      }}
    >
      {showLabel && (
        <label htmlFor={triggerId} className="text-field font-medium text-ink">
          {label}
        </label>
      )}
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        disabled={disabled}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-describedby={describedBy}
        data-invalid={invalid || undefined}
        onPointerDown={onTriggerPointerDown}
        onClick={onTriggerClick}
        onKeyDown={onTriggerKeyDown}
        onKeyUp={(event) => {
          if (event.key === " ") event.preventDefault();
        }}
        className="flex min-h-field w-full items-center justify-between gap-3 rounded-input border border-edge bg-shell px-4 text-left text-field text-ink transition-[color,border-color,scale] duration-short ease-ui active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 [@media(hover:hover)_and_(pointer:fine)]:hover:border-ink-subtle/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent data-[invalid=true]:border-warn [aria-expanded=true]:focus-visible:outline-none"
      >
        <span
          className={cn(
            "min-w-0 text-left wrap-anywhere",
            selected ? "text-ink" : "text-ink-subtle",
          )}
        >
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

      {mobileSheet ? (
        <Sheet
          open={open}
          onClose={closeList}
          title={label}
          returnFocus={() => triggerRef.current}
          initialFocus={searchable ? () => searchRef.current : undefined}
        >
          {searchable && <div className="mb-2">{searchField}</div>}
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            className="divide-y divide-line overflow-hidden rounded-row bg-inset"
          >
            {!visibleItems.length && (
              <li className="px-4 py-3 text-callout text-ink-muted">No matches.</li>
            )}
            {visibleItems.map((option, index) => {
              const isSelected = option.value === value;
              const heading =
                option.group && option.group !== visibleItems[index - 1]?.group
                  ? option.group
                  : null;
              return (
                <li key={option.value} role="none">
                  {heading && (
                    <p className="px-4 pb-1 pt-2 text-caption font-semibold text-ink-subtle">
                      {heading}
                    </p>
                  )}
                  <motion.button
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={option.disabled}
                    whileTap={option.disabled || reduce ? undefined : press}
                    transition={spring.snappy}
                    onClick={() => choose(option)}
                    className={cn(
                      "flex min-h-13 w-full items-center justify-between gap-3 px-4 py-3 text-left text-callout transition-colors duration-micro ease-ui focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
                      option.disabled
                        ? "cursor-not-allowed text-ink-subtle opacity-60"
                        : isSelected
                          ? "bg-shell/70 font-semibold text-ink"
                          : "text-ink active:bg-line/50",
                    )}
                  >
                    <span>{option.label}</span>
                    {isSelected && (
                      <Check aria-hidden className="size-4.5 shrink-0 text-accent" weight="bold" />
                    )}
                  </motion.button>
                </li>
              );
            })}
          </ul>
        </Sheet>
      ) : (
        <AnimatePresence>
          {open && (
            <motion.ul
              key="listbox"
              ref={menuRef}
              id={listId}
              role="listbox"
              aria-label={label}
              tabIndex={-1}
              onKeyDown={onListKeyDown}
              onPointerDown={onListPointerDown}
              onPointerUp={onListPointerUp}
              onPointerCancel={() => {
                tappedRef.current = -1;
              }}
              onClick={onListClick}
              initial={
                openVia === "keyboard" || reduce
                  ? false
                  : { opacity: 0, scale: 0.96, y: anchor?.placement === "up" ? 4 : -4 }
              }
              animate={{
                opacity: anchor ? 1 : 0,
                scale: 1,
                y: 0,
              }}
              exit={
                openVia === "keyboard" || reduce
                  ? { opacity: 0, transition: { duration: 0 } }
                  : {
                      opacity: 0,
                      scale: 0.97,
                      y: anchor?.placement === "up" ? 3 : -3,
                      transition: { duration: 0.12, ease: FADE_EASE },
                    }
              }
              transition={
                openVia === "keyboard" || reduce
                  ? { duration: 0 }
                  : { duration: duration.micro, ease: ease.out }
              }
              style={{
                top: anchor?.top ?? 0,
                left: anchor?.placement === "aligned" ? -4 : 0,
                width: anchor?.placement === "aligned" ? "calc(100% + 8px)" : "100%",
                maxHeight: anchor?.maxHeight,
                transformOrigin: anchor?.placement === "up" ? "bottom center" : "top center",
                visibility: anchor ? "visible" : "hidden",
              }}
              className="absolute z-30 overflow-y-auto overscroll-contain rounded-lg border border-line bg-surface-2 p-1 shadow-overlay"
            >
              {searchable && (
                <li role="none" className="-mx-1 -mt-1 mb-1">
                  {searchField}
                </li>
              )}
              {!visibleItems.length && (
                <li role="none" className="px-3 py-2 text-callout text-ink-muted">
                  No matches.
                </li>
              )}
              {visibleItems.map((option, index) => {
                const isSelected = option.value === value;
                const heading =
                  option.group && option.group !== visibleItems[index - 1]?.group
                    ? option.group
                    : null;
                return (
                  <li key={option.value} role="none">
                    {heading && (
                      <p className="px-3 pb-0.5 pt-2 text-caption font-semibold text-ink-subtle">
                        {heading}
                      </p>
                    )}
                    <div
                      ref={(element) => {
                        optionRefs.current[index] = element;
                      }}
                      role="option"
                      aria-selected={isSelected}
                      aria-disabled={option.disabled || undefined}
                      tabIndex={-1}
                      className={cn(
                        "flex min-h-11 w-full items-center justify-between gap-3 rounded-xs px-3 text-left text-callout transition-colors duration-micro ease-ui",
                        option.disabled
                          ? "cursor-not-allowed text-ink-subtle opacity-60"
                          : isSelected
                            ? "cursor-pointer bg-inset/50 text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                            : "cursor-pointer text-ink-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-inset/30 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink focus-visible:bg-muted focus-visible:text-ink focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
                      )}
                    >
                      {option.label}
                      {isSelected && (
                        <Check aria-hidden className="size-4 text-ink" weight="bold" />
                      )}
                    </div>
                  </li>
                );
              })}
            </motion.ul>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}
