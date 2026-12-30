"use client";

import { useId, useRef, useState } from "react";
import { Armchair } from "@phosphor-icons/react/dist/csr/Armchair";
import { Bank } from "@phosphor-icons/react/dist/csr/Bank";
import { CreditCard } from "@phosphor-icons/react/dist/csr/CreditCard";
import { Wallet } from "@phosphor-icons/react/dist/csr/Wallet";
import { Hospital } from "@phosphor-icons/react/dist/csr/Hospital";
import { Heartbeat } from "@phosphor-icons/react/dist/csr/Heartbeat";
import { PiggyBank } from "@phosphor-icons/react/dist/csr/PiggyBank";
import type { Icon } from "@phosphor-icons/react/dist/lib/types";
import { Car } from "@phosphor-icons/react/dist/csr/Car";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { DeviceMobile } from "@phosphor-icons/react/dist/csr/DeviceMobile";
import { Heart } from "@phosphor-icons/react/dist/csr/Heart";
import { House } from "@phosphor-icons/react/dist/csr/House";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { FIELDS, type IntakeValue, type PickerField } from "@/lib/intake";
import { quoteProducts } from "@/lib/quote-products";
import { dispatchRefineQuery } from "@/lib/refine-event";
import {
  PICKER_EMPTY_HINT,
  pickerChoices,
  pickerHelp,
  type PickerOption,
} from "@/lib/picker-options";
import { readRecentPicker, rememberRecentPicker } from "@/lib/picker-recents";
import { Sheet } from "@/components/ui/Sheet";
import { IntakeMic } from "./IntakeMic";

const icons: Record<string, Icon> = {
  "insurance-quote": Wallet,
  "card-statement": CreditCard,
  "home-agreement": House,
  "loan-agreement": Bank,
  "vehicle-finance": Car,
  "debt-consolidation": Wallet,
  "gap-cover": Hospital,
  "funeral-cover": Heart,
  personal: Bank,
  home: House,
  limit: CreditCard,
  payoff: Wallet,
  hospital: Hospital,
  saver: PiggyBank,
  all: Heartbeat,
  car: Car,
  building: House,
  contents: Armchair,
  life: Heart,
  phone: DeviceMobile,
};

/** Long lists open as a searchable bottom sheet on small screens. */
const SHEET_THRESHOLD = 8;
function smallViewport() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(max-width: 639px)").matches
  );
}

interface Group {
  id: string;
  label: string;
  items: PickerOption[];
}

export function ProductPicker({
  field,
  value,
  onChange,
  describedBy,
  invalid,
}: {
  field: PickerField;
  value: IntakeValue;
  onChange: (value: IntakeValue) => void;
  describedBy?: string;
  invalid: boolean;
}) {
  const { label, placeholder } = FIELDS[field];
  const choices = pickerChoices(field);
  const checkValues = new Set(
    choices.filter((item) => item.value in quoteProducts).map((item) => item.value),
  );
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const sheetInput = useRef<HTMLInputElement>(null);
  const selected = choices.find((item) => item.value === value);
  const [open, setOpen] = useState(!selected);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const [helpOpen, setHelpOpen] = useState(false);
  const [recents, setRecents] = useState<string[]>(() =>
    readRecentPicker(
      field,
      choices.map((item) => item.value),
    ),
  );
  const help = pickerHelp(field);
  const longList = choices.length > SHEET_THRESHOLD;

  const words = query
    .toLowerCase()
    .trim()
    .replace(/\b(loans|cards|plans)\b/g, (word) => word.slice(0, -1))
    .split(/\s+/);
  const matches = choices.filter((item) => {
    const terms = (item.label + " " + item.description + " " + item.terms).toLowerCase();
    return words.every((word) => terms.includes(word));
  });

  const recentSet = new Set(recents);
  const groups: Group[] = [];
  const recentItems = recents
    .map((recent) => matches.find((item) => item.value === recent))
    .filter((item): item is PickerOption => Boolean(item));
  if (recentItems.length) groups.push({ id: "recent", label: "Recent", items: recentItems });
  for (const item of matches) {
    if (recentSet.has(item.value)) continue;
    let group = groups.find((entry) => entry.id === item.group);
    if (!group) {
      group = { id: item.group, label: item.group, items: [] };
      groups.push(group);
    }
    group.items.push(item);
  }
  const flat = groups.flatMap((group) => group.items);

  function close() {
    setOpen(false);
    setQuery("");
    setActive(-1);
  }
  function openList() {
    if (longList && smallViewport()) {
      setOpen(false);
      setQuery("");
      setActive(-1);
      setSheetOpen(true);
      return;
    }
    setOpen(true);
  }
  function closeSheet() {
    setSheetOpen(false);
    setQuery("");
    setActive(-1);
  }
  function choose(id: string) {
    rememberRecentPicker(field, id);
    setRecents(
      readRecentPicker(
        field,
        choices.map((item) => item.value),
      ),
    );
    if (checkValues.has(id) && id in quoteProducts) {
      const check = id as keyof typeof quoteProducts;
      dispatchRefineQuery(
        quoteProducts[check].label.startsWith("Check")
          ? quoteProducts[check].label
          : "Compare " + quoteProducts[check].label,
      );
    } else {
      onChange(id);
    }
    close();
  }
  function handleKeyDown(
    event: React.KeyboardEvent<HTMLInputElement>,
    listboxId: string,
    items: PickerOption[],
  ) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && (open || sheetOpen)) {
      event.stopPropagation();
      if (sheetOpen) closeSheet();
      else close();
    } else if (event.key === "Enter" && (open || sheetOpen)) {
      event.preventDefault();
      event.stopPropagation();
      const match = items[active] ?? (items.length === 1 ? items[0] : undefined);
      if (match) {
        choose(match.value);
        if (sheetOpen) setSheetOpen(false);
        else input.current?.blur();
      }
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!items.length) return;
      const next =
        event.key === "ArrowDown" ? (active + 1) % items.length : active <= 0 ? items.length - 1 : active - 1;
      setActive(next);
      document
        .getElementById(listboxId + items[next].value)
        ?.scrollIntoView?.({ block: "nearest" });
    }
  }

  const renderGroups = (idPrefix: string, itemsForGroups: Group[], inSheet: boolean) => {
    let flatIndex = -1;
    return itemsForGroups.map((group) => (
      <div
        key={group.id}
        role="group"
        aria-labelledby={`${idPrefix}-group-${group.id}`}
        className="py-1"
      >
        <p
          id={`${idPrefix}-group-${group.id}`}
          className="px-2 pb-1 pt-2 text-caption font-medium text-ink-muted"
        >
          {group.label}
        </p>
        {group.items.map((item) => {
          flatIndex += 1;
          const index = flatIndex;
          const Icon = icons[item.value] ?? Wallet;
          const optionId = idPrefix + item.value;
          const descId = `${optionId}-desc`;
          return (
            <div
              key={item.value}
              role="presentation"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                choose(item.value);
                if (inSheet) setSheetOpen(false);
                else input.current?.blur();
              }}
              className={`cursor-pointer rounded-control px-2 py-1 transition-colors duration-micro hover:bg-inset ${
                index === active ? "bg-inset" : ""
              }`}
            >
              <div
                id={optionId}
                role="option"
                aria-selected={item.value === value}
                aria-describedby={descId}
                className="flex min-h-11 items-center gap-3 text-callout font-medium text-ink"
              >
                <Icon aria-hidden className="size-5 shrink-0 text-verify" />
                {item.label}
                {item.value === value && (
                  <Check aria-hidden className="ml-auto size-5 shrink-0 text-verify" />
                )}
              </div>
              <p id={descId} className="pl-8 text-caption text-ink-muted">
                {item.description}
              </p>
            </div>
          );
        })}
      </div>
    ));
  };

  const expanded = open || sheetOpen;
  return (
    <div
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <div className="flex items-center gap-2 rounded-input border border-line bg-inset pl-3 focus-within:border-line-strong">
        <MagnifyingGlass aria-hidden className="size-5 shrink-0 text-ink-muted" />
        <input
          ref={input}
          role="combobox"
          aria-autocomplete="list"
          aria-label={label}
          aria-expanded={expanded}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={
            open && flat[active] ? listId + flat[active].value : undefined
          }
          aria-invalid={invalid}
          aria-describedby={describedBy}
          autoComplete="off"
          placeholder={placeholder}
          className="min-h-12 min-w-0 flex-1 bg-transparent text-field text-ink outline-none placeholder:text-ink-muted"
          value={open ? query : (selected?.label ?? "")}
          onFocus={() => openList()}
          onClick={() => openList()}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(-1);
            setOpen(true);
            if (selected) onChange(undefined);
          }}
          onKeyDown={(event) => handleKeyDown(event, listId, flat)}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={expanded ? "Hide options" : "Show options"}
          className="grid size-11 shrink-0 place-items-center text-ink-muted"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (expanded) {
              close();
              closeSheet();
            } else {
              input.current?.focus();
              openList();
            }
          }}
        >
          <CaretDown aria-hidden className={expanded ? "rotate-180" : ""} />
        </button>
        <IntakeMic
          label={`Speak ${label.toLowerCase()}`}
          onHeard={(transcript) => {
            setQuery(transcript);
            setActive(-1);
            setOpen(true);
            input.current?.focus();
          }}
        />
      </div>
      {open && !sheetOpen && (
        <>
          <div
            role="listbox"
            aria-label={label + " options"}
            id={listId}
            className="mt-2"
          >
            {renderGroups(listId, groups, false)}
          </div>
          {!flat.length && (
            <div role="status" className="py-2 text-callout text-ink-muted">
              <p>{PICKER_EMPTY_HINT}</p>
              <button
                type="button"
                className="min-h-11 font-medium text-ink underline underline-offset-4"
                onClick={() => {
                  setQuery("");
                  setActive(-1);
                  input.current?.focus();
                }}
              >
                Show all types
              </button>
            </div>
          )}
        </>
      )}
      {help && (
        <div className="mt-2">
          <button
            type="button"
            aria-expanded={helpOpen}
            onClick={() => setHelpOpen((value) => !value)}
            className="inline-flex min-h-11 items-center rounded-control px-1 text-caption font-medium text-ink-muted underline-offset-4 transition-colors duration-short ease-ui [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Not sure which one?
          </button>
          {helpOpen && (
            <div className="rounded-input bg-inset p-3 text-callout">
              <p className="font-medium text-ink">{help.title}</p>
              <dl className="mt-2 space-y-2">
                {help.items.map((item) => (
                  <div key={item.label}>
                    <dt className="font-medium text-ink">{item.label}</dt>
                    <dd className="text-ink-muted">{item.description}</dd>
                  </div>
                ))}
              </dl>
              <button
                type="button"
                className="mt-2 min-h-11 font-medium text-ink underline underline-offset-4"
                onClick={() => {
                  setHelpOpen(false);
                  setOpen(true);
                  input.current?.focus();
                  openList();
                }}
              >
                Back to the list
              </button>
            </div>
          )}
        </div>
      )}
      {longList && (
        <Sheet
          open={sheetOpen}
          onClose={closeSheet}
          title={label}
          compactHeader
          returnFocus={() => input.current}
          initialFocus={() => sheetInput.current as HTMLElement}
        >
          <div className="flex flex-col gap-3">
            <div className="sticky top-0 z-10 -mx-5 bg-shell/95 px-5 pb-2 backdrop-blur-sm sm:-mx-6 sm:px-6">
              <div className="flex items-center gap-2 rounded-input border border-line bg-inset pl-3 focus-within:border-line-strong">
                <MagnifyingGlass aria-hidden className="size-5 shrink-0 text-ink-muted" />
                <input
                  ref={sheetInput}
                  type="search"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-label={`Search ${label}`}
                  aria-expanded={sheetOpen}
                  aria-controls={sheetOpen ? `${listId}-sheet` : undefined}
                  aria-activedescendant={
                    sheetOpen && flat[active] ? `${listId}-sheet${flat[active].value}` : undefined
                  }
                  autoComplete="off"
                  placeholder={placeholder}
                  className="min-h-12 min-w-0 flex-1 bg-transparent text-field text-ink outline-none placeholder:text-ink-muted"
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setActive(-1);
                  }}
                  onKeyDown={(event) => handleKeyDown(event, `${listId}-sheet`, flat)}
                />
              </div>
            </div>
            <div
              role="listbox"
              aria-label={label + " options"}
              id={`${listId}-sheet`}
            >
              {renderGroups(`${listId}-sheet`, groups, true)}
            </div>
            {!flat.length && (
              <div role="status" className="py-2 text-callout text-ink-muted">
                <p>{PICKER_EMPTY_HINT}</p>
                <button
                  type="button"
                  className="min-h-11 font-medium text-ink underline underline-offset-4"
                  onClick={() => {
                    setQuery("");
                    setActive(-1);
                  }}
                >
                  Show all types
                </button>
              </div>
            )}
          </div>
        </Sheet>
      )}
    </div>
  );
}
