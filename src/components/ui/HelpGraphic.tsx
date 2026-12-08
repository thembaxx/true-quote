"use client";

import { Receipt, Scales } from "@phosphor-icons/react";

/**
 * Decorative help header graphic (Link agents-card language, doc 08 §8):
 * halftone dot fade behind two tilted tiles. Client component because the
 * Phosphor icons carry context and cannot render from the server page.
 */
export function HelpGraphic() {
  return (
    <div
      aria-hidden
      className="relative mt-8 h-40 overflow-hidden rounded-card border border-line bg-surface sm:h-44"
    >
      <div className="halftone-dots absolute inset-0" />
      <div className="relative flex h-full items-center justify-center">
        <span className="grid size-20 rotate-8 place-items-center rounded-card-md bg-brand-900 text-brand-200 shadow-link-card">
          <Scales className="size-8" />
        </span>
        <span className="-ml-5 grid size-20 -rotate-8 place-items-center rounded-card-md border border-line bg-surface-raised text-ink shadow-link-card">
          <Receipt className="size-8" />
        </span>
      </div>
    </div>
  );
}
