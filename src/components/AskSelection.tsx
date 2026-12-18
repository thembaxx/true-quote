"use client";
import { useEffect, useState } from "react";
import { dispatchFillIntent } from "@/lib/refine-event";
import { Button } from "./ui/Button";
export function AskSelection() {
  const [quote, select] = useState("");
  useEffect(() => {
    function inspect() {
      const s = window.getSelection();
      const start = s?.anchorNode?.parentElement?.closest("[data-answer]");
      const text = s?.toString().trim() ?? "";
      select(
        start &&
          start === s?.focusNode?.parentElement?.closest("[data-answer]") &&
          text.length <= 400 &&
          !start.querySelector("input:focus,textarea:focus")
          ? text
          : "",
      );
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") select("");
    };
    document.addEventListener("selectionchange", inspect);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("selectionchange", inspect);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  if (!quote) return null;
  return (
    <div
      className="fixed top-20 left-1/2 z-50 flex w-max max-w-[95vw] -translate-x-1/2 gap-3 rounded-input border border-line bg-shell px-3 text-body shadow-overlay"
      onMouseDown={(e) => e.preventDefault()}
    >
      <button
        type="button"
        className="min-h-11 font-medium text-accent"
        onClick={() => {
          dispatchFillIntent(
            "Please explain this passage from the answer, keeping my inputs unchanged. “" +
              quote.replace(/(?:R|ZAR)?\s*\d[\d ,.%\u00a0\u202f]*/g, " [figure] ") +
              "”",
            true,
          );
          window.getSelection()?.removeAllRanges();
          select("");
        }}
      >
        Ask about selection{/\d/.test(quote) ? " · omit figures" : ""}
      </button>
      <button type="button" className="min-h-11 text-ink" onClick={() => select("")}>
        Dismiss
      </button>
    </div>
  );
}
