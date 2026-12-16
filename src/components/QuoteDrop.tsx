"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Sheet } from "./ui/Sheet";
import { formatZar } from "@/lib/engine/money";
const Review = dynamic(() => import("./ImportQuote").then((m) => m.ImportQuote), {
  // Reserve the closed reader disclosure's summary row (64px) the
  // loaded ImportQuote opens with, so the sheet does not grow a line
  // when the chunk lands.
  loading: () => (
    <p role="status" className="min-h-16">
      Opening local reader…
    </p>
  ),
});
const keys = ["excessZar", "initiationFeeZar", "monthlyServiceFeeZar", "gpCopayZar"];
const Drop = createContext<{
  open: (file?: File) => void;
  values: Record<string, string>;
}>({ open: () => {}, values: {} });
export function useQuoteDrop() {
  return useContext(Drop);
}
export function QuoteDrop({ children }: { children: ReactNode }) {
  const [file, set] = useState<File | null | undefined>();
  const [values, save] = useState<Record<string, string>>({});
  const close = () => set(undefined);
  return (
    <Drop.Provider value={{ open: (f) => set(f ?? null), values }}>
      {children}
      {file !== undefined && (
        <Sheet
          open
          title="Review an existing quote"
          onClose={close}
          returnFocus={() => document.getElementById("intent")}
        >
          <div className="space-y-3 text-body">
            <p>
              Selected amounts stay in this conversation until you refresh. Use them in a budget
              check without sending them in chat.
            </p>
            <Review
              initialFile={file}
              charges={keys}
              apply={(key, value) => save((old) => ({ ...old, [key]: value }))}
            />
            {Object.keys(values).length > 0 && (
              <>
                <p role="status">
                  Ready for a budget check ·{" "}
                  {Object.values(values)
                    .map((v) => formatZar(Number(v)))
                    .join(" · ")}
                </p>
                <button type="button" className="min-h-11 text-accent" onClick={() => save({})}>
                  Clear reviewed amounts
                </button>
              </>
            )}
            <button
              type="button"
              className="block min-h-11 rounded-control bg-accent-fill px-4 font-medium text-on-accent"
              onClick={close}
            >
              Return to draft
            </button>
          </div>
        </Sheet>
      )}
    </Drop.Provider>
  );
}
