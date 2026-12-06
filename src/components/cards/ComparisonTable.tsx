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
    <div className="overflow-x-auto rounded-card border border-line bg-surface shadow-rest max-sm:overflow-visible">
      <table className="w-full min-w-[620px] table-fixed border-collapse text-left max-sm:block max-sm:min-w-0">
        <caption className="sr-only">
          Comparison options. Price, fine print and lock action for each option.
        </caption>
        <thead className="max-sm:sr-only">
          <tr className="border-b border-line">
            <th scope="col" className="w-[28%] sticky left-0 z-10 bg-surface px-4 py-3 text-left font-mono text-micro uppercase text-ink-subtle">
              Plan
            </th>
            <th scope="col" className="w-[12%] px-4 py-3 text-right font-mono text-micro uppercase text-ink-subtle">
              {annual ? "/ year" : "/ month"}
            </th>
            <th scope="col" className="w-[56%] px-4 py-3 text-left font-mono text-micro uppercase text-ink-subtle">
              The catch
            </th>
            <th scope="col" className="w-11 px-2 py-3">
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
      className={`group border-b border-line odd:bg-muted/20 last:border-0 transition-colors duration-short hover:bg-muted/50 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-4 max-sm:px-4 max-sm:py-3.5 ${
        best ? "border-l-2 border-l-accent" : ""
      } ${blocked ? "cursor-not-allowed" : "cursor-pointer"}`}
    >
      <th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-3.5 text-left align-top group-hover:bg-muted/50 max-sm:static max-sm:col-auto max-sm:bg-transparent max-sm:p-0">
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
          <span className="flex min-w-0 flex-col items-start gap-1">
            <span className="text-footnote text-ink-muted">{item.provider}</span>
            <span className="font-serif text-[1.05rem] font-semibold leading-snug text-ink">{item.name}</span>
            {best && (
              <span className="inline-flex shrink-0 items-center rounded-full bg-accent-fill px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.06em] text-on-accent">
                Best match
              </span>
            )}
          </span>
        </button>
      </th>
      <td className="px-4 py-3.5 text-right align-top max-sm:px-0 max-sm:py-0">
        <span className="flex items-start justify-end gap-2">
          <span className="flex flex-col items-end">
            <span className="hidden font-mono text-micro uppercase text-ink-subtle max-sm:block">
              {annual ? "/ year" : "/ month"}
            </span>
            <span className="figure text-figure-row text-ink">
              {formatZar(annual ? (item.annualTotalZar ?? item.monthlyZar) : item.monthlyZar)}
            </span>
          </span>
          <CaretRight aria-hidden className="mt-5 size-4 shrink-0 text-ink-subtle sm:hidden" />
        </span>
      </td>
      <td className="px-4 py-3.5 align-top max-sm:col-span-2 max-sm:px-0 max-sm:pt-2.5">
        <span className="mb-1 hidden font-mono text-micro uppercase text-ink-subtle max-sm:block">
          The catch
        </span>
        <span className="text-callout leading-relaxed text-ink">{item.finePrintCatch}</span>
        {blocked && (
          <span className="mt-1.5 flex items-start gap-1.5 text-caption text-warn">
            <WarningCircle aria-hidden className="mt-0.5 size-3.5 shrink-0" weight="fill" />
            The rate table does not back this figure.
          </span>
        )}
      </td>
      <td className="px-2 py-3.5 text-right align-top max-sm:hidden">
        {!blocked && (
          <span aria-hidden className="inline-grid size-11 place-items-center rounded-full text-ink-subtle transition-colors group-hover:text-accent">
            <Lock className="size-4" />
          </span>
        )}
      </td>
    </tr>
  );
}
