"use client";
import { useRef, useState } from "react";
import { CaretDown, Check } from "@phosphor-icons/react";
import type { InlineOffer } from "@/lib/inline-result";
import { Sheet } from "./ui/Sheet";

export function PlanPicker({
  label,
  offers,
  selected,
  exclude,
  choose,
}: {
  label: string;
  offers: InlineOffer[];
  selected: InlineOffer;
  exclude?: string;
  choose: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, search] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const filtered = offers.filter((o) =>
    (o.provider + " " + o.name).toLowerCase().includes(query.toLowerCase().trim()),
  );
  const close = () => {
    setOpen(false);
    search("");
  };
  return (
    <div className="min-w-0">
      <button
        type="button"
        ref={trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={label + " · " + selected.provider + " · " + selected.name}
        className="flex min-h-12 w-full items-center justify-between gap-1 rounded-input bg-inset px-3 py-2 text-left text-body wrap-anywhere"
        onClick={() => {
          search("");
          setOpen(true);
        }}
      >
        <span className="min-w-0">
          <span className="block text-ink-muted">{label}</span>
          <strong>{selected.provider}</strong> · {selected.name}
        </span>
        <CaretDown className="size-5 shrink-0" aria-hidden />
      </button>
      <Sheet open={open} title={label} onClose={close} returnFocus={() => trigger.current}>
        <div className="space-y-2 text-body">
          {offers.length > 6 && (
            <label className="block">
              Find a provider or plan
              <input
                className="mt-1 block min-h-11 w-full rounded-input border border-line-strong bg-shell px-3"
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
          )}
          {!filtered.length && <p role="status">No matches. Try part of the provider’s name.</p>}
          <fieldset className="divide-y divide-line">
            <legend className="sr-only">{label}</legend>
            {filtered.map((o) => (
              <label
                key={o.productId}
                className="flex min-h-11 items-center gap-3 py-3 wrap-anywhere"
              >
                <input
                  type="radio"
                  name={label}
                  className="size-5 shrink-0 accent-accent"
                  disabled={exclude === o.productId}
                  checked={selected.productId === o.productId}
                  onChange={() => {
                    choose(o.productId);
                    close();
                  }}
                />
                <span>
                  <strong>{o.provider}</strong> · {o.name}
                  {exclude === o.productId && (
                    <span className="block text-ink-muted">
                      Already selected alongside this plan
                    </span>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            onClick={close}
            className="inline-flex min-h-11 items-center gap-2 font-medium text-accent"
          >
            <Check aria-hidden />
            Done
          </button>
        </div>
      </Sheet>
    </div>
  );
}
