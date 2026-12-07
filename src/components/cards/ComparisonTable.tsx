"use client";

import { useRef } from "react";
import { CaretRight, SealCheck, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { formatZar } from "@/lib/engine/money";
import { ease } from "@/lib/motion";
import type { QuoteCategory } from "@/components/quote-context";
import { useOfferDetail } from "@/components/offer-detail-context";
import { useBlockedLock } from "@/components/verify-context";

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
 * figure: plan, price, catch. A row is one hit target that opens the detail
 * sheet, and arrow keys move between rows.
 */
export function ComparisonTable({ items }: { items: TableItem[] }) {
  const { openOffer } = useOfferDetail();
  const rows = useRef<(HTMLButtonElement | null)[]>([]);
  const annual = items.every((item) => typeof item.annualTotalZar === "number");

  const move = (index: number) => rows.current[index]?.focus();

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: ease.out }}
      className="overflow-x-auto rounded-card border border-line bg-surface px-4 max-sm:overflow-visible sm:px-5"
    >
      <table className="w-full table-fixed border-collapse text-left max-sm:block">
        <caption className="sr-only">
          Comparison options. Price and fine print for each option.
        </caption>
        <thead className="max-sm:sr-only">
          <tr className="border-b border-line">
            <th scope="col" className="w-[26%] py-3.5 pr-4 text-left font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-ink-subtle">
              Plan
            </th>
            <th scope="col" className="w-[15%] px-3 py-3.5 text-right font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-ink-subtle">
              {annual ? "/ year" : "/ month"}
            </th>
            <th scope="col" className="w-[59%] px-3 py-3.5 text-left font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-ink-subtle">
              The catch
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
                openOffer({
                  productId: item.productId,
                  category: item.category,
                  provider: item.provider,
                  name: item.name,
                  monthlyZar: item.monthlyZar,
                  annualTotalZar: item.annualTotalZar,
                  rank: item.rank,
                  finePrintCatch: item.finePrintCatch,
                  source: "2025 rate table",
                  basis: annual
                    ? "Annual total for this option."
                    : "Indicative monthly premium before scheme rules and underwriting.",
                })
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
    </motion.div>
  );
}

function TableRow({
  item,
  index,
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
    <motion.tr
      onClick={onOpen}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: Math.min(index, 5) * 0.035, ease: ease.out }}
      className="group cursor-pointer border-b border-line transition-colors duration-short last:border-0 hover:bg-surface-raised/80 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-4 max-sm:py-4"
    >
      <th scope="row" className="py-4 pr-4 text-left align-top max-sm:static max-sm:col-auto max-sm:p-0">
        <button
          ref={register}
          type="button"
          aria-label={`View details for ${item.provider} ${item.name}`}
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
          className="flex w-full flex-col items-start gap-1 rounded-control text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
        >
          <span className="flex min-w-0 flex-col items-start gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-subtle">
              {item.provider}
            </span>
            <span className="font-sans text-[1.0625rem] font-semibold leading-snug tracking-[-0.01em] text-ink">
              {item.name}
            </span>
            {best && (
              <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-verify">
                <SealCheck aria-hidden className="size-3" weight="fill" />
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
            <span className="font-mono text-[1.1875rem] font-medium tabular-nums leading-none tracking-[-0.02em] text-ink">
              {formatZar(annual ? (item.annualTotalZar ?? item.monthlyZar) : item.monthlyZar)}
            </span>
          </span>
          <CaretRight
            aria-hidden
            className="mt-5 size-4 shrink-0 text-ink-subtle transition-transform duration-short group-hover:translate-x-0.5 sm:hidden"
          />
        </span>
      </td>
      <td className="px-3 py-4 align-top max-sm:col-span-2 max-sm:px-0 max-sm:pt-2.5">
        <span className="mb-1 hidden font-mono text-micro uppercase text-ink-subtle max-sm:block">
          The catch
        </span>
        <span className="line-clamp-2 text-[0.9375rem] leading-[1.55] text-ink">{item.finePrintCatch}</span>
        {blocked && (
          <span className="mt-1.5 flex items-start gap-1.5 text-caption text-warn">
            <WarningCircle aria-hidden className="mt-0.5 size-3.5 shrink-0" weight="fill" />
            The rate table does not back this figure.
          </span>
        )}
      </td>
    </motion.tr>
  );
}
