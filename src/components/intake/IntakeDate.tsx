"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type Ref,
} from "react";
import { CalendarDots } from "@phosphor-icons/react/dist/csr/CalendarDots";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { CaretLeft } from "@phosphor-icons/react/dist/csr/CaretLeft";
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import {
  ageFromDateOfBirth,
  formatIsoDateLong,
  MAX_AGE,
  MIN_AGE,
  parseIsoDate,
} from "@/lib/intake";
import { duration, ease } from "@/lib/motion";
import { FIELD_INPUT } from "./field-styles";
import { IntakeMic } from "./IntakeMic";
import { spokenDateToIso } from "@/lib/spoken-date";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** Monday first, the South African week. */
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const;

/** Years per page in the year grid, with the chosen year sitting mid-page. */
const YEAR_PAGE = 12;
const YEAR_PAGE_OFFSET = 5;

const pad = (value: number): string => String(value).padStart(2, "0");

const isoOf = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

const displayOf = (date: Date): string =>
  `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;

const startOfMonth = (date: Date): Date => new Date(date.getFullYear(), date.getMonth(), 1);

const addDays = (date: Date, days: number): Date => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

/** A day the engines can price: not every date is a valid date of birth. */
function isSelectable(date: Date): boolean {
  const age = ageFromDateOfBirth(date);
  return age >= MIN_AGE && age <= MAX_AGE;
}

/** Whether any day in the month falls inside the priced age range. */
function monthIsSelectable(year: number, month: number): boolean {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const oldest = ageFromDateOfBirth(first);
  const youngest = ageFromDateOfBirth(last);
  // Age grows through the month, so the span is valid unless it is entirely
  // below the youngest age or entirely above the oldest.
  return !(youngest < MIN_AGE) && !(oldest > MAX_AGE);
}

/**
 * `12051990` and `12/05/1990` both become `12/05/1990`; digits are capped at eight.
 * A pasted ISO date (`1990-05-12`) is reordered rather than read day-first,
 * which would otherwise scramble it into `19/90/0512`.
 */
function maskDateInput(raw: string): string {
  const iso = /^\s*(\d{4})[-/](\d{2})[-/](\d{2})\s*$/.exec(raw);
  const digits = iso ? `${iso[3]}${iso[2]}${iso[1]}` : raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** A complete typed date as ISO. Real-day checking is `validateStep`'s job. */
function isoFromMasked(text: string): string | undefined {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) return undefined;
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function displayFromIso(value: string | undefined): string {
  const date = value ? parseIsoDate(value) : null;
  return date ? displayOf(date) : "";
}

/** Where the calendar opens when nothing is chosen: a plausible birth year, not today. */
function defaultBirthMonth(): Date {
  return new Date(new Date().getFullYear() - 35, 0, 1);
}

const iconButton =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink-muted transition-[color,background-color,scale] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

const cellBase =
  "flex h-11 items-center justify-center rounded-control text-callout transition-[color,background-color,scale] duration-micro ease-ui active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent";

/**
 * Date of birth as a typed field with a real calendar inside it. The calendar
 * can only land on a date the engines price (ages 18 to 100), so an impossible
 * answer is never one tap away; a typed date is still validated on Continue.
 * The age is calculated under the field as the date changes.
 */
export function IntakeDate({
  label,
  value,
  onChange,
  describedBy,
  invalid = false,
  shake = "",
  shakeRef,
}: {
  label: ReactNode;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
  describedBy?: string;
  invalid?: boolean;
  /** The caller's invalid-shake class, kept on the field it belongs to. */
  shake?: string;
  /** The caller's shake-retrigger ref, attached to the root below. */
  shakeRef?: Ref<HTMLDivElement>;
}) {
  const baseId = useId();
  const rangeId = `${baseId}-age`;
  const popoverId = `${baseId}-calendar`;

  const [text, setText] = useState(() => displayFromIso(value));
  const lastEmitted = useRef<string | undefined>(value);
  useEffect(() => {
    if (value !== lastEmitted.current) {
      lastEmitted.current = value;
      setText(displayFromIso(value));
    }
  }, [value]);

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"days" | "months" | "years">("days");
  const [cursor, setCursor] = useState<Date>(() => defaultBirthMonth());
  const [pendingFocus, setPendingFocus] = useState<string | null>(null);
  // On a phone the card often sits near the bottom of the screen, so the
  // calendar opens upwards when below the field would run off the viewport.
  const [dropUp, setDropUp] = useState(false);
  // The views grow as the reader drills in (years 206px, days 372px, days
  // with Clear date 425px), so the direction chosen at open can overflow
  // the viewport by the time a day grid exists — or start off-screen when
  // the estimate at open was short. Refit on every view: flip toward the
  // side with more room when the needed side cannot hold the popover, and
  // cap the height to the space that side has (the popover scrolls inside
  // its cap, header sticky, so every day stays reachable).
  const [popMaxH, setPopMaxH] = useState<number | undefined>(undefined);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const dayRefs = useRef(new Map<string, HTMLButtonElement>());
  const reduce = useReducedMotion();

  const selected = value ? parseIsoDate(value) : null;

  // "Today" is captured once: the age readout and the range bounds should not
  // change mid-session, and reading the clock during render is impure.
  const [today] = useState(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  });
  const earliestYear = today.getFullYear() - MAX_AGE;
  const latestYear = today.getFullYear() - MIN_AGE;

  const days = useMemo(() => {
    const first = startOfMonth(cursor);
    // Monday-first grid: getDay() is Sunday-first, so shift it.
    const offset = (first.getDay() + 6) % 7;
    return Array.from({ length: 42 }, (_, index) => addDays(first, index - offset));
  }, [cursor]);

  /** The one day Tab can land on when the grid has focus. */
  const focusableDay = useMemo(() => {
    if (
      selected &&
      isSelectable(selected) &&
      selected.getMonth() === cursor.getMonth() &&
      selected.getFullYear() === cursor.getFullYear()
    ) {
      return isoOf(selected);
    }
    for (let day = 1; day <= 31; day += 1) {
      const candidate = new Date(cursor.getFullYear(), cursor.getMonth(), day);
      if (candidate.getMonth() !== cursor.getMonth()) break;
      if (isSelectable(candidate)) return isoOf(candidate);
    }
    // A month the range rules out entirely still shows a stop for Tab.
    return isoOf(days[0]);
  }, [cursor, days, selected]);

  // The year page keeps the year in view near its middle: five older years and
  // six younger ones, so a birth date usually lands on the first page.
  const decadeStart = cursor.getFullYear() - YEAR_PAGE_OFFSET;

  useEffect(() => {
    if (!open) return;
    const fitPopover = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      const pop = dialogRef.current;
      if (!rect || !pop) return;
      // The usable space ends where occluders/clippers begin, not at the
      // viewport edges: the sticky desk header covers the top (the card's
      // stacking context loses to it), the dock covers the bottom, and the
      // first overflow-hidden ancestor (the deck slot's measuring wrapper)
      // CLIPS the popover at its own top edge — measured: an upward popover
      // extending past the slot top had its header row cut off entirely.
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
      const natural = pop.scrollHeight;
      let up = dropUp;
      if (!up && natural + 6 > below && above > below) up = true;
      else if (up && natural + 6 > above && below > above) up = false;
      if (up !== dropUp) setDropUp(up);
      // 14px absorbs the 6px anchor margin plus border/rounding at the edge.
      const space = (up ? above : below) - 14;
      setPopMaxH(Math.max(160, Math.min(natural, space)));
    };
    const frame = window.requestAnimationFrame(fitPopover);
    window.addEventListener("resize", fitPopover);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", fitPopover);
    };
    // Re-running after a flip is stable: the flip only ever moves toward
    // the side with more space, so the next fit confirms the same choice.
  }, [open, view, dropUp]);

  // Focus lands inside the calendar each time it opens or drills into a view,
  // never on the month arrows, so a keyboard user is not dropped back outside.
  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => {
      const root = dialogRef.current;
      if (!root) return;
      const target =
        root.querySelector<HTMLButtonElement>('[data-autofocus="true"]') ??
        root.querySelector<HTMLButtonElement>("button:not(:disabled)");
      target?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, view]);

  // A day reached by arrow keys may sit in another month: move the grid there,
  // then focus the button once it exists.
  useEffect(() => {
    if (!pendingFocus) return;
    const target = dayRefs.current.get(pendingFocus);
    if (target) {
      target.focus();
      setPendingFocus(null);
    }
  }, [pendingFocus, cursor]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const openCalendar = () => {
    const base = selected ?? defaultBirthMonth();
    // Roughly the height of the day grid, the tallest view.
    const CALENDAR_HEIGHT = 380;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const below = window.innerHeight - rect.bottom;
      setDropUp(below < CALENDAR_HEIGHT && rect.top > below);
    }
    setCursor(startOfMonth(base));
    setView(selected ? "days" : "years");
    setOpen(true);
  };

  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  };

  const chooseDay = (date: Date) => {
    if (!isSelectable(date)) return;
    const next = isoOf(date);
    lastEmitted.current = next;
    setText(displayOf(date));
    onChange(next);
    close(true);
  };

  const changeText = (raw: string) => {
    const masked = maskDateInput(raw);
    setText(masked);
    const next = isoFromMasked(masked);
    lastEmitted.current = next;
    onChange(next);
  };

  const moveFocus = (next: Date) => {
    if (!isSelectable(next)) return;
    const key = isoOf(next);
    if (next.getMonth() !== cursor.getMonth() || next.getFullYear() !== cursor.getFullYear()) {
      setCursor(startOfMonth(next));
      setPendingFocus(key);
    } else {
      dayRefs.current.get(key)?.focus();
    }
  };

  const onDayKeyDown = (event: KeyboardEvent<HTMLButtonElement>, date: Date) => {
    const offset = (date.getDay() + 6) % 7;
    let next: Date;
    switch (event.key) {
      case "ArrowLeft":
        next = addDays(date, -1);
        break;
      case "ArrowRight":
        next = addDays(date, 1);
        break;
      case "ArrowUp":
        next = addDays(date, -7);
        break;
      case "ArrowDown":
        next = addDays(date, 7);
        break;
      case "Home":
        next = addDays(date, -offset);
        break;
      case "End":
        next = addDays(date, 6 - offset);
        break;
      case "PageUp":
        next = new Date(date.getFullYear(), date.getMonth() - 1, date.getDate());
        break;
      case "PageDown":
        next = new Date(date.getFullYear(), date.getMonth() + 1, date.getDate());
        break;
      default:
        return;
    }
    event.preventDefault();
    moveFocus(next);
  };

  const step = (direction: -1 | 1) => {
    if (view === "years") {
      const nextYear = cursor.getFullYear() + direction * YEAR_PAGE;
      const start = nextYear - YEAR_PAGE_OFFSET;
      // Never step into a window that holds no priced year at all.
      if (start + YEAR_PAGE - 1 < earliestYear || start > latestYear) return;
      setCursor(new Date(nextYear, cursor.getMonth(), 1));
    } else if (view === "months") {
      const nextYear = cursor.getFullYear() + direction;
      if (nextYear < earliestYear || nextYear > latestYear) return;
      setCursor(new Date(nextYear, cursor.getMonth(), 1));
    } else {
      const next = new Date(cursor.getFullYear(), cursor.getMonth() + direction, 1);
      if (next.getFullYear() < earliestYear || next.getFullYear() > latestYear) return;
      if (!monthIsSelectable(next.getFullYear(), next.getMonth())) return;
      setCursor(next);
    }
  };

  const title =
    view === "days"
      ? `${MONTH_NAMES[cursor.getMonth()]} ${cursor.getFullYear()}`
      : view === "months"
        ? String(cursor.getFullYear())
        : `${decadeStart} – ${decadeStart + YEAR_PAGE - 1}`;

  const stepLabel = view === "years" ? `${YEAR_PAGE} years` : view === "months" ? "year" : "month";

  // The age readout: the app does the arithmetic, and says when a typed date is
  // outside the priced range before the person presses Continue.
  let ageText = "";
  let ageWarn = false;
  if (selected) {
    const age = ageFromDateOfBirth(selected);
    if (selected > today) {
      ageText = "That date is in the future.";
      ageWarn = true;
    } else if (age < MIN_AGE) {
      ageText = `Age ${age}. You must be ${MIN_AGE} or older.`;
      ageWarn = true;
    } else if (age > MAX_AGE) {
      ageText = `Age ${age}. The oldest age priced is ${MAX_AGE}.`;
      ageWarn = true;
    } else {
      ageText = `Age ${age}, born ${formatIsoDateLong(isoOf(selected))}`;
    }
  } else if (text.length === 10) {
    ageText = "That date does not exist. Check the day and month.";
    ageWarn = true;
  }

  // The limit line under the field is always on screen (the money fields'
  // range line, in date form): it states the priced ages while the field is
  // empty or part-typed, then yields to the calculated age or the warning.
  const described = [describedBy, rangeId].filter(Boolean).join(" ") || undefined;
  const [micHint, setMicHint] = useState("");

  return (
    <div ref={shakeRef} className={`flex flex-col gap-2 ${shake}`}>
      <label
        id={`${baseId}-label`}
        htmlFor={`${baseId}-input`}
        className="flex items-center gap-1 text-field font-medium"
      >
        {label}
      </label>
      <div
        ref={wrapperRef}
        className="flex items-start gap-2"
        onBlur={(event: FocusEvent<HTMLDivElement>) => {
          if (!open) return;
          const next = event.relatedTarget as Node | null;
          if (next && wrapperRef.current?.contains(next)) return;
          setOpen(false);
        }}
      >
        <div className="relative min-w-0 flex-1">
          <input
            id={`${baseId}-input`}
            type="text"
            inputMode="numeric"
            autoComplete="bday"
            enterKeyHint="next"
            value={text}
            placeholder="e.g. 12/05/1990"
            onChange={(event) => changeText(event.target.value)}
            onBlur={() => {
              // A half-typed date is not a value: drop it rather than leave
              // something on screen the card is not going to send.
              if (text !== "" && !/^\d{2}\/\d{2}\/\d{4}$/.test(text)) {
                lastEmitted.current = value;
                setText(displayFromIso(value));
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && open) {
                event.preventDefault();
                close(true);
              }
            }}
            aria-labelledby={`${baseId}-label`}
            aria-invalid={invalid || undefined}
            aria-describedby={described}
            className={`${FIELD_INPUT} pr-12 tabular-nums`}
          />
          <button
            ref={triggerRef}
            type="button"
            aria-label="Open calendar to choose date of birth"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls={open ? popoverId : undefined}
            onClick={() => (open ? close(false) : openCalendar())}
            className={`absolute right-1 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-control text-ink-muted transition-[color,background-color,scale] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
              open ? "text-ink" : ""
            }`}
          >
            <CalendarDots aria-hidden className="size-5" weight="regular" />
          </button>

          <AnimatePresence>
            {open && (
              <motion.div
                id={popoverId}
                ref={dialogRef}
                role="dialog"
                aria-label="Choose your date of birth"
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    close(true);
                  }
                }}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: dropUp ? 4 : -4, scale: 0.98 }}
                animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, y: dropUp ? 4 : -4, scale: 0.98 }}
                transition={{ duration: duration.micro, ease: ease.out }}
                style={{ maxHeight: popMaxH }}
                className={`absolute left-0 z-40 w-[min(20rem,100%)] overflow-y-auto overscroll-contain rounded-lg border border-line bg-surface-raised p-2 shadow-overlay ${
                  dropUp
                    ? "bottom-full mb-1.5 origin-bottom-right"
                    : "top-full mt-1.5 origin-top-right"
                }`}
              >
                <div className="sticky top-0 z-10 flex items-center justify-between gap-1 bg-surface-raised">
                  <button
                    type="button"
                    aria-label={`Previous ${stepLabel}`}
                    onClick={() => step(-1)}
                    className={iconButton}
                  >
                    <CaretLeft aria-hidden className="size-4" weight="bold" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setView(view === "days" ? "months" : "years")}
                    disabled={view === "years"}
                    aria-label={
                      view === "days"
                        ? `Choose month and year, showing ${title}`
                        : view === "months"
                          ? `Choose year, showing ${title}`
                          : title
                    }
                    className="inline-flex min-h-11 items-center gap-1 rounded-control px-2 text-callout font-semibold text-ink transition-[color,scale] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink-muted active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:text-ink"
                  >
                    {title}
                    {view !== "years" && (
                      <CaretDown aria-hidden className="size-3.5 text-ink-subtle" weight="bold" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={`Next ${stepLabel}`}
                    onClick={() => step(1)}
                    className={iconButton}
                  >
                    <CaretRight aria-hidden className="size-4" weight="bold" />
                  </button>
                </div>

                {view === "days" && (
                  <div className="mt-1">
                    <div aria-hidden className="grid grid-cols-7 pb-1">
                      {WEEKDAYS.map((day) => (
                        <span
                          key={day}
                          className="flex h-7 items-center justify-center text-caption font-medium text-ink-subtle"
                        >
                          {day}
                        </span>
                      ))}
                    </div>
                    <div className="grid grid-cols-7 gap-0.5">
                      {days.map((date) => {
                        const key = isoOf(date);
                        const outside = date.getMonth() !== cursor.getMonth();
                        const enabled = isSelectable(date);
                        const isSelected = selected !== null && isoOf(selected) === key;
                        const tone = isSelected
                          ? "bg-ink font-semibold text-shell"
                          : !enabled
                            ? "cursor-not-allowed text-ink-faint opacity-60"
                            : outside
                              ? "text-ink-subtle [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted"
                              : "text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted";
                        return (
                          <button
                            key={key}
                            ref={(element) => {
                              if (element) dayRefs.current.set(key, element);
                              else dayRefs.current.delete(key);
                            }}
                            type="button"
                            disabled={!enabled}
                            tabIndex={focusableDay === key ? 0 : -1}
                            data-autofocus={focusableDay === key || undefined}
                            aria-label={formatIsoDateLong(key)}
                            aria-pressed={isSelected}
                            onClick={() => chooseDay(date)}
                            onKeyDown={(event) => onDayKeyDown(event, date)}
                            className={`${cellBase} ${tone}`}
                          >
                            {date.getDate()}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {view === "months" && (
                  <div className="mt-1 grid grid-cols-3 gap-1">
                    {MONTH_NAMES.map((month, index) => {
                      const available = monthIsSelectable(cursor.getFullYear(), index);
                      const active = index === cursor.getMonth();
                      return (
                        <button
                          key={month}
                          type="button"
                          disabled={!available}
                          data-autofocus={(active && available) || undefined}
                          onClick={() => {
                            setCursor(new Date(cursor.getFullYear(), index, 1));
                            setView("days");
                          }}
                          className={`${cellBase} ${
                            !available
                              ? "cursor-not-allowed text-ink-faint opacity-60"
                              : active
                                ? "bg-ink font-semibold text-shell"
                                : "text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted"
                          }`}
                        >
                          {month.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                )}

                {view === "years" && (
                  <div className="mt-1 grid grid-cols-4 gap-1">
                    {Array.from({ length: YEAR_PAGE }, (_, index) => {
                      const year = decadeStart + index;
                      const available = year >= earliestYear && year <= latestYear;
                      const active = year === cursor.getFullYear();
                      return (
                        <button
                          key={year}
                          type="button"
                          disabled={!available}
                          data-autofocus={(active && available) || undefined}
                          onClick={() => {
                            setCursor(new Date(year, cursor.getMonth(), 1));
                            setView("months");
                          }}
                          className={`${cellBase} ${
                            !available
                              ? "cursor-not-allowed text-ink-faint opacity-60"
                              : active
                                ? "bg-ink font-semibold text-shell"
                                : "text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted"
                          }`}
                        >
                          {year}
                        </button>
                      );
                    })}
                  </div>
                )}

                {value && (
                  <div className="mt-1 flex justify-end border-t border-line pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        lastEmitted.current = undefined;
                        setText("");
                        onChange(undefined);
                      }}
                      className="inline-flex min-h-11 items-center rounded-control px-2 text-caption font-medium text-ink-muted transition-[color,scale] duration-micro ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    >
                      Clear date
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <IntakeMic
          label="Speak date of birth"
          onHeard={(transcript) => {
            const iso = spokenDateToIso(transcript);
            if (!iso) {
              setMicHint(`Could not read a date from "${transcript}". Type it as DD/MM/YYYY.`);
              return;
            }
            setMicHint("");
            lastEmitted.current = iso;
            setText(displayFromIso(iso));
            onChange(iso);
          }}
        />
      </div>
      {micHint && (
        <p role="status" className="text-footnote text-ink-muted">
          {micHint}
        </p>
      )}

      <p
        id={rangeId}
        aria-live="polite"
        className={`tabular-nums ${
          ageWarn ? "text-footnote text-warn" : "text-caption text-ink-subtle"
        }`}
      >
        {ageText || `Ages ${MIN_AGE} to ${MAX_AGE}`}
      </p>
    </div>
  );
}
