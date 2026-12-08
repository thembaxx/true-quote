"use client";

import { WarningCircle } from "@phosphor-icons/react";
import { Card } from "@/components/ui/Card";
import { keepMoneyTogether } from "@/lib/keep-money";

/**
 * A tool's own assumptions and caveats, copied verbatim into the open. The
 * verifier refuses any item a tool in this turn did not return, so the card
 * can only restate the table's terms, never add new ones.
 */
export function CaveatsCard({
  title = "Worth knowing",
  items,
}: {
  title?: string;
  items: string[];
}) {
  if (items.length === 0) return null;
  return (
    <Card as="article" className="flex flex-col gap-3 p-3">
      <div className="rounded-row bg-inset px-4 py-3.5">
        <p className="flex items-center gap-1.5 text-caption font-semibold leading-none text-warn">
          <WarningCircle aria-hidden className="size-3.5 shrink-0" weight="fill" />
          {title}
        </p>
        <ul className="mt-2.5 flex list-disc flex-col gap-1.5 pl-5 text-callout leading-[1.48] text-ink">
          {items.map((item, index) => (
            <li key={index} className="text-pretty">
              {keepMoneyTogether(item)}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
