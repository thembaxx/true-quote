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
import {
  INSURANCE_PRODUCT_OPTIONS,
  FIELDS,
  comparisonChoices,
  type IntakeValue,
  type PickerField,
} from "@/lib/intake";
import { quoteProducts, quoteKinds } from "@/lib/quote-products";
import { dispatchRefineQuery } from "@/lib/refine-event";
import { PRODUCTS } from "@/lib/products";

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
const insurance = INSURANCE_PRODUCT_OPTIONS.map(({ value, label }) => {
  const product = PRODUCTS.find((item) => item.insuranceProduct === value);
  return {
    value,
    label,
    terms: [product?.label, ...(product?.keywords ?? [])].join(" ").toLowerCase(),
  };
});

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
  const category =
    field === "insuranceProduct" ? "insurance" : field === "medicalPlanType" ? null : "credit";
  const checks = quoteKinds.filter((kind) => quoteProducts[kind].category === category);
  const choices = [
    ...(field === "insuranceProduct" ? insurance : comparisonChoices[field]),
    ...checks.map((value) => ({
      value,
      label: quoteProducts[value].label,
      terms: quoteProducts[value].terms,
    })),
  ];
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const selected = choices.find((item) => item.value === value);
  const [open, setOpen] = useState(!selected);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const words = query
    .toLowerCase()
    .trim()
    .replace(/\b(loans|cards|plans)\b/g, (word) => word.slice(0, -1))
    .split(/\s+/);
  const matches = choices.filter((item) => {
    const terms = (item.label + " " + item.terms).toLowerCase();
    return words.every((word) => terms.includes(word));
  });
  function close() {
    setOpen(false);
    setQuery("");
    setActive(-1);
  }
  function choose(id: string) {
    const check = checks.find((kind) => kind === id);
    if (check)
      dispatchRefineQuery(
        quoteProducts[check].label.startsWith("Check")
          ? quoteProducts[check].label
          : "Compare " + quoteProducts[check].label,
      );
    else onChange(id);
    close();
  }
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
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={
            open && matches[active] ? listId + matches[active].value : undefined
          }
          aria-invalid={invalid}
          aria-describedby={describedBy}
          autoComplete="off"
          placeholder={placeholder}
          className="min-h-12 min-w-0 flex-1 bg-transparent text-field text-ink outline-none placeholder:text-ink-muted"
          value={open ? query : (selected?.label ?? "")}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(-1);
            setOpen(true);
            if (selected) onChange(undefined);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Escape" && open) {
              event.stopPropagation();
              close();
            } else if (event.key === "Enter" && open) {
              event.preventDefault();
              event.stopPropagation();
              const match = matches[active] ?? (matches.length === 1 ? matches[0] : undefined);
              if (match) choose(match.value);
            } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              if (!matches.length) return;
              const next =
                event.key === "ArrowDown"
                  ? (active + 1) % matches.length
                  : active <= 0
                    ? matches.length - 1
                    : active - 1;
              setActive(next);
              document
                .getElementById(listId + matches[next].value)
                ?.scrollIntoView?.({ block: "nearest" });
            }
          }}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label={open ? "Hide options" : "Show options"}
          className="grid size-11 shrink-0 place-items-center text-ink-muted"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            if (open) close();
            else {
              input.current?.focus();
              setOpen(true);
            }
          }}
        >
          <CaretDown aria-hidden className={open ? "rotate-180" : ""} />
        </button>
      </div>
      {open && (
        <>
          <ul
            role="listbox"
            aria-label={label + " options"}
            id={listId}
            className="mt-2 divide-y divide-line"
          >
            {matches.map(({ value: id, label }, index) => {
              const Icon = icons[id];
              return (
                <li
                  key={id}
                  id={listId + id}
                  role="option"
                  aria-selected={id === value}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    choose(id);
                    input.current?.blur();
                  }}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 px-2 text-callout font-medium text-ink transition-colors duration-micro hover:bg-inset ${index === active ? "bg-inset" : ""}`}
                >
                  <Icon aria-hidden className="size-5 shrink-0 text-verify" />
                  {label}
                  {id === value && <Check aria-hidden className="ml-auto size-5 text-verify" />}
                </li>
              );
            })}
          </ul>
          {!matches.length && (
            <p role="status" className="py-2 text-callout text-ink-muted">
              No matches.{" "}
              <button
                type="button"
                className="min-h-11 font-medium text-ink"
                onClick={() => {
                  setQuery("");
                  input.current?.focus();
                }}
              >
                Show all types
              </button>
            </p>
          )}
        </>
      )}
    </div>
  );
}
