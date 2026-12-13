"use client";

import { Receipt, Scales } from "@phosphor-icons/react";

/**
 * Decorative help header graphic (Link agents-card language, doc 08 §8):
 * two tilted tiles on the flat inset well (no atmospheric backdrop,
 * per the spec). Client component because the
 * Phosphor icons carry context and cannot render from the server page.
 */
export function HelpGraphic() {
  return (
    <div
      aria-hidden
      className="relative mt-8 h-40 overflow-hidden rounded-card border border-line bg-inset sm:h-44"
    >
      <div className="relative flex h-full items-center justify-center">
        <span className="grid size-20 rotate-8 place-items-center rounded-card-sm bg-ink text-canvas shadow-link-card">
          <Scales className="size-8" />
        </span>
        <span className="-ml-5 grid size-20 -rotate-8 place-items-center rounded-card-sm border border-line bg-shell text-accent shadow-link-card">
          <Receipt className="size-8" />
        </span>
      </div>
    </div>
  );
}
