"use client";
import { useRef, useState } from "react";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import type { InlineOffer } from "@/lib/inline-result";
import { Sheet } from "./ui/Sheet";
import { RadioGroup, RadioOption } from "./ui/RadioGroup";
import { ProviderTile } from "./ui/ProviderMark";
import { Input } from "./ui/Input";

export function PlanPicker({
  label,
  offers,
  selected,
  compact = false,
  exclude,
  choose,
}: {
  label: string;
  offers: InlineOffer[];
  selected: InlineOffer;
  compact?: boolean;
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
        aria-label={label + ", " + selected.provider + ", " + selected.name}
        className={
          compact
            ? "flex h-full min-h-12 w-full flex-col gap-2 rounded-input bg-inset p-2.5 text-left text-callout wrap-anywhere focus-visible:outline-accent"
            : "flex min-h-12 w-full items-center justify-between gap-1 rounded-input bg-inset px-3 py-2 text-left text-body wrap-anywhere"
        }
        onClick={() => {
          search("");
          setOpen(true);
        }}
      >
        {compact ? (
          <>
            <span className="flex w-full items-center justify-between gap-1">
              <ProviderTile name={selected.provider} size="sm" />
              <CaretDown className="size-4 shrink-0 text-verify" aria-hidden weight="bold" />
            </span>
            <span className="min-w-0">
              <strong className="block font-semibold text-ink">{selected.provider}</strong>
              <span className="block text-caption text-ink-muted">{selected.name}</span>
            </span>
          </>
        ) : (
          <>
            <span className="min-w-0">
              <span className="block text-ink-muted">{label}</span>
              <strong>{selected.provider}</strong>, {selected.name}
            </span>
            <CaretDown className="size-5 shrink-0" aria-hidden />
          </>
        )}
      </button>
      <Sheet open={open} title={label} onClose={close} returnFocus={() => trigger.current}>
        <div className="space-y-2 text-body">
          {offers.length > 6 && (
            <label className="block">
              Find a provider or plan
              <Input
                className="mt-1"
                type="search"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
          )}
          {!filtered.length && <p role="status">No matches. Try part of the provider’s name.</p>}
          <RadioGroup
            label={label}
            value={selected.productId}
            onValueChange={(id) => {
              choose(id);
              close();
            }}
            className="divide-y divide-line"
          >
            {filtered.map((o) => (
              <RadioOption
                key={o.productId}
                value={o.productId}
                disabled={exclude === o.productId}
                label={
                  <>
                    <strong>{o.provider}</strong>, {o.name}
                  </>
                }
                description={
                  exclude === o.productId ? "Already selected alongside this plan" : undefined
                }
                className="py-3"
              />
            ))}
          </RadioGroup>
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
