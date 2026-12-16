"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Sheet } from "./ui/Sheet";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
const LocalQuotes = dynamic(() => import("./LocalQuotes"));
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
const keys = [
  "monthlyFeeZar",
  "excessZar",
  "initiationFeeZar",
  "monthlyServiceFeeZar",
  "gpCopayZar",
];
const Drop = createContext<{
  open: (file?: File | File[]) => void;
  values: Record<string, string>;
}>({ open: () => {}, values: {} });
export function useQuoteDrop() {
  return useContext(Drop);
}
export function QuoteDrop({ children }: { children: ReactNode }) {
  const [files, set] = useState<File[] | undefined>();
  const [current, select] = useState(0);
  const [message, notify] = useState("");
  const [confirmed, confirm] = useState<Record<string, string>[]>([]);
  const [names, rename] = useState<string[]>([]);
  const [origins, origin] = useState<Record<string, File>>({});
  function open(input?: File | File[]) {
    const next: File[] = [];
    for (const f of !input ? [] : Array.isArray(input) ? input : [input]) {
      if (
        !next.some(
          (t) => t.name === f.name && t.size === f.size && t.lastModified === f.lastModified,
        )
      )
        next.push(f);
    }
    notify(
      next.length > 4
        ? "Review up to four documents at a time. Only the first four were added."
        : Array.isArray(input) && input.length !== next.length
          ? "Repeated files with matching name, size and date were skipped."
          : "",
    );
    select(0);
    origin({});
    set(next.slice(0, 4));
    confirm([]);
    rename([]);
  }
  const labels: Record<string, string> = {
    baseline: "Monthly payment",
    monthlyFeeZar: "Monthly fee",
    excessZar: "Excess",
    initiationFeeZar: "Initiation fee",
    monthlyServiceFeeZar: "Monthly service fee",
    gpCopayZar: "GP co-payment",
  };

  const [values, save] = useState<Record<string, string>>({});
  const close = () => {
    set(undefined);
    confirm([]);
    rename([]);
    origin({});
  };
  const file = files?.[current] ?? null;
  return (
    <Drop.Provider value={{ open, values }}>
      {children}
      {files !== undefined && (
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
            <label className="block">
              Choose up to four quotes
              <input
                className="block min-h-11 w-full file:min-h-11 file:text-accent"
                type="file"
                multiple
                accept=".pdf,.txt,.csv"
                aria-label="Existing quote"
                onChange={(e) => {
                  if (e.target.files?.length) open(Array.from(e.target.files));
                  e.target.value = "";
                }}
              />
            </label>
            <LocalQuotes
              file={file}
              reopen={(f) => {
                const prior = files.findIndex(
                  (x) =>
                    x.name === f.name && x.size === f.size && x.lastModified === f.lastModified,
                );
                if (prior >= 0) {
                  select(prior);
                  return;
                }
                if (files.length >= 4) {
                  notify("Remove a document before opening another.");
                  return;
                }
                set([...files, f]);
                select(files.length);
                notify("");
              }}
            />
            {message && <p role="status">{message}</p>}
            {files.length > 0 && (
              <p>
                Review one file at a time. Check the dates, cover, term and exclusions yourself.
                Confirming a value replaces that charge in the budget check.
              </p>
            )}
            {files.map((f, i) => (
              <div className="flex items-center gap-2" key={i}>
                <button
                  type="button"
                  aria-pressed={current === i}
                  className="min-h-11 min-w-0 flex-1 rounded-input px-2 text-left wrap-anywhere aria-pressed:bg-inset"
                  onClick={() => select(i)}
                >
                  {i + 1} · {f.name} {confirmed[i] ? "· Reviewed amounts" : ""}
                </button>
                <button
                  type="button"
                  className="min-h-11 text-catch"
                  aria-label={"Remove " + f.name}
                  onClick={() => {
                    set(files.filter((t) => t !== f));
                    confirm(confirmed.filter((_, j) => i !== j));
                    rename(names.filter((_, j) => j !== i));
                    select(0);
                    save(
                      Object.fromEntries(Object.entries(values).filter(([k]) => origins[k] !== f)),
                    );
                    origin(Object.fromEntries(Object.entries(origins).filter(([, t]) => t !== f)));
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
            {file && (
              <Review
                key={JSON.stringify([file.name, file.lastModified, file.size])}
                initialFile={file}
                charges={keys}
                embedded
                apply={(key, value) => {
                  save((old) => ({ ...old, [key]: value }));
                  origin((old) => ({ ...old, [key]: file }));
                  confirm((old) =>
                    files.map((_, i) => (i === current ? { ...old[i], [key]: value } : old[i])),
                  );
                  rename(files.map((f) => f.name));
                }}
              />
            )}
            {confirmed.filter(Boolean).length > 1 && (
              <section className="space-y-2 border-y border-line py-3">
                <h3 className="font-medium">Reviewed documents</h3>
                {Object.entries(labels).map(([key, label]) => {
                  const rows = confirmed.flatMap((c, i) =>
                    c?.[key] ? [{ value: Number(c[key]), i }] : [],
                  );
                  return (
                    rows.length > 0 && (
                      <div key={key}>
                        <strong>{label}</strong>
                        {rows.map(({ value, i }) => (
                          <p className="wrap-anywhere" key={i}>
                            {names[i]} · {formatZar(value)}
                          </p>
                        ))}
                        {rows.length === 2 && (
                          <p>
                            Difference ·{" "}
                            {formatZar(
                              toZar(Math.abs(toCents(rows[0].value) - toCents(rows[1].value))),
                            )}
                          </p>
                        )}
                      </div>
                    )
                  );
                })}
              </section>
            )}
            {Object.keys(values).length > 0 && (
              <>
                <p role="status">
                  Ready for a budget check ·{" "}
                  {Object.entries(values)
                    .map(([key, v]) => labels[key] + " " + formatZar(Number(v)))
                    .join(" · ")}
                </p>
                <button
                  type="button"
                  className="min-h-11 text-accent"
                  onClick={() => {
                    save({});
                    confirm([]);
                    origin({});
                  }}
                >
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
