"use client";

import { useRef } from "react";
import { CaretRight, Lock, WarningCircle } from "@phosphor-icons/react";
import { formatZar } from "@/lib/engine/money";
import { useQuote, type QuoteCategory } from "@/components/quote-context";
import { useBlockedLock, useTurnId } from "@/components/verify-context";

export interface TableItem {
  productId: string;
  category: QuoteCategory;
  provider: string;
  name: string;
  monthlyZar: number;
  finePrintCatch: string;
  rank?: number;
  annualTotalZar?: number;
}

/**
 * The scan view. It reads the same props as the cards, so it cannot invent a
 * figure: plan, price, catch. A row is one hit target that opens the lock
 * sheet, and arrow keys move between rows.
 */
export function ComparisonTable({ items }: { items: TableItem[] }) {
  const { openQuote } = useQuote();
  const turnId = useTurnId();
  const rows = useRef<(HTMLButtonElement | null)[]>([]);
  const annual = items.every((item) => typeof item.annualTotalZar === "number");

  const move = (index: number) => rows.current[index]?.focus();

  return (
    <div className="overflow-x-auto border-y border-line max-sm:overflow-visible">
      <table className="w-full table-fixed border-collapse text-left max-sm:block">
        <caption className="sr-only">
          Comparison options. Price, fine print and lock action for each option.
        </caption>
        <thead className="max-sm:sr-only">
          <tr className="border-b border-line">
            <th scope="col" className="w-[26%] py-3 pr-4 text-left font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-ink-subtle">
              Plan
            </th>
            <th scope="col" className="w-[12%] px-3 py-3 text-right font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-ink-subtle">
              {annual ? "/ year" : "/ month"}
            </th>
            <th scope="col" className="w-[55%] px-3 py-3 text-left font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-ink-subtle">
              The catch
            </th>
            <th scope="col" className="w-10 py-3 pl-2">
              <span className="sr-only">Lock</span>
            </th>
          </tr>
        </thead>
        <tbody className="max-sm:block">
          {items.map((item, index) => (
            <TableRow
              key={item.productId}
              item={item}
              index={index}
              annual={annual}
              onOpen={() =>
                openQuote(
                  {
                    productId: item.productId,
                    category: item.category,
                    provider: item.provider,
                    name: item.name,
                    monthlyZar: item.monthlyZar,
                    finePrintCatch: item.finePrintCatch,
                  },
                  turnId ? { kind: "turn", turnId } : undefined,
                )
              }
              register={(node) => {
                rows.current[index] = node;
              }}
              onArrow={(direction) => {
                const next = (index + direction + items.length) % items.length;
                move(next);
              }}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TableRow({
  item,
  annual,
  onOpen,
  register,
  onArrow,
}: {
  item: TableItem;
  index: number;
  annual: boolean;
  onOpen: () => void;
  register: (node: HTMLButtonElement | null) => void;
  onArrow: (direction: number) => void;
}) {
  const blocked = useBlockedLock(item.productId);
  const best = item.rank === 1;

  return (
    <tr
      onClick={blocked ? undefined : onOpen}
      className={`group border-b border-line transition-colors duration-short last:border-0 hover:bg-muted/45 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-4 max-sm:py-4 ${
        blocked ? "cursor-not-allowed" : "cursor-pointer"
      }`}
    >
      <th scope="row" className="py-4 pr-4 text-left align-top max-sm:static max-sm:col-auto max-sm:p-0">
        <button
          ref={register}
          type="button"
          disabled={blocked}
          aria-label={`Lock quote for ${item.provider} ${item.name}`}
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              onArrow(1);
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              onArrow(-1);
            }
          }}
          className="flex w-full flex-col items-start gap-1 rounded-control text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-not-allowed"
        >
          <span className="flex min-w-0 flex-col items-start gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-subtle">
              {item.provider}
            </span>
            <span className="font-sans text-[1.125rem] font-semibold leading-snug tracking-[-0.01em] text-ink">
              {item.name}
            </span>
            {best && (
              <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.06em] text-verify">
                <span aria-hidden className="size-1 rounded-full bg-current" />
                Best match
              </span>
            )}
          </span>
        </button>
      </th>
      <td className="px-3 py-4 text-right align-top max-sm:px-0 max-sm:py-0">
        <span className="flex items-start justify-end gap-2">
          <span className="flex flex-col items-end">
            <span className="hidden font-mono text-micro uppercase text-ink-subtle max-sm:block">
              {annual ? "/ year" : "/ month"}
            </span>
            <span className="font-mono text-[1.25rem] font-medium tabular-nums leading-none tracking-[-0.02em] text-ink">
              {formatZar(annual ? (item.annualTotalZar ?? item.monthlyZar) : item.monthlyZar)}
            </span>
          </span>
          <CaretRight aria-hidden className="mt-5 size-4 shrink-0 text-ink-subtle sm:hidden" />
        </span>
      </td>
      <td className="px-3 py-4 align-top max-sm:col-span-2 max-sm:px-0 max-sm:pt-2.5">
        <span className="mb-1 hidden font-mono text-micro uppercase text-ink-subtle max-sm:block">
          The catch
        </span>
        <span className="text-[1rem] leading-[1.55] text-ink">{item.finePrintCatch}</span>
        {blocked && (
          <span className="mt-1.5 flex items-start gap-1.5 text-caption text-warn">
            <WarningCircle aria-hidden className="mt-0.5 size-3.5 shrink-0" weight="fill" />
            The rate table does not back this figure.
          </span>
        )}
      </td>
      <td className="py-4 pl-2 text-right align-top max-sm:hidden">
        {!blocked && (
          <span aria-hidden className="inline-grid size-11 place-items-center rounded-control text-ink-subtle transition-colors group-hover:bg-accent-soft group-hover:text-accent">
            <Lock className="size-4" />
          </span>
        )}
      </td>
    </tr>
  );
}
