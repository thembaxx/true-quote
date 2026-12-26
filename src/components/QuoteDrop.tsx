"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { FilePlus } from "@phosphor-icons/react/dist/csr/FilePlus";
import { LockSimple } from "@phosphor-icons/react/dist/csr/LockSimple";
import { CheckCircle } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { Button } from "./ui/Button";
import { Sheet } from "./ui/Sheet";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { dispatchFillIntent } from "@/lib/refine-event";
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
    const existing = files ?? [];
    const next = [...existing];
    const incoming = !input ? [] : Array.isArray(input) ? input : [input];
    for (const f of incoming) {
      if (
        !next.some(
          (t) => t.name === f.name && t.size === f.size && t.lastModified === f.lastModified,
        )
      )
        next.push(f);
    }
    notify(
      next.length > 4
        ? "You can review four quotes at a time. Remove one to add another."
        : existing.length + incoming.length !== next.length
          ? "Repeated files with matching name, size and date were skipped."
          : "",
    );
    if (next.length > existing.length && existing.length < 4) select(existing.length);
    set(next.slice(0, 4));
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
          compactHeader
          footer={
            <Button fullWidth variant="brand" onClick={close}>
              Return to draft
            </Button>
          }
          onClose={close}
          returnFocus={() => document.getElementById("intent")}
        >
          <div className="quote-import space-y-4 text-body">
            {!file && (
              <div className="quote-intro">
                <h3 className="quote-provider">
                  Check your <em className="not-italic text-ink-muted">quote</em>
                </h3>
                <p className="mt-2 text-ink-muted">
                  Check the amounts against the original, then choose which to use in your budget.
                </p>
              </div>
            )}
            <p className="flex items-start gap-2 text-ink-muted">
              <LockSimple aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-muted" />
              {file
                ? "Files stay on this device. Refreshing clears selected amounts."
                : "Your files stay on this device. Selected amounts stay in this conversation until you refresh."}
            </p>
            {files.length < 4 && (
              <label className="quote-picker" data-compact={file ? true : undefined}>
                <FilePlus className="size-6 shrink-0" aria-hidden />
                <span>
                  <span className="block font-semibold">
                    {file ? "Add another quote" : "Choose up to four quotes"}
                  </span>
                  {!file && (
                    <span className="block text-ink-muted">PDF, TXT or CSV, 5 MB per file</span>
                  )}
                </span>
                <input
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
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
            )}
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
                Check dates, cover, term and exclusions. Each amount you confirm replaces that
                charge in your budget.
              </p>
            )}
            {files.map((f, i) => (
              <div className="flex items-center gap-2" key={i}>
                <button
                  type="button"
                  aria-pressed={current === i}
                  className="quote-file min-h-12 min-w-0 flex-1 rounded-control px-3 py-2 text-left wrap-anywhere aria-pressed:bg-inset aria-pressed:text-ink"
                  onClick={() => select(i)}
                >
                  {i + 1}, {f.name}{" "}
                  {confirmed[i] && (
                    <span className="flex items-center gap-1 text-verify">
                      <CheckCircle aria-hidden className="size-4" /> Reviewed amounts
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className="min-h-11 text-catch"
                  aria-label={"Remove " + f.name}
                  onClick={() => {
                    notify("");
                    set(files.filter((t) => t !== f));
                    confirm(confirmed.filter((_, j) => i !== j));
                    rename(names.filter((_, j) => j !== i));
                    select(
                      i < current ? current - 1 : Math.min(current, Math.max(0, files.length - 2)),
                    );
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
              <section className="quote-reviewed space-y-3 border-y border-line py-4">
                <h3 className="text-title-3 font-semibold">Reviewed documents</h3>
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
                            {names[i]}, {formatZar(value)}
                          </p>
                        ))}
                        {rows.length === 2 && (
                          <p>
                            Difference,{" "}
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
              <div className="grid gap-2">
                <p role="status">
                  Ready for a budget check,{" "}
                  {Object.entries(values)
                    .map(([key, v]) => labels[key] + " " + formatZar(Number(v)))
                    .join(", ")}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="min-h-11 rounded-full bg-accent-fill px-4 font-semibold text-on-accent motion-safe:transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                    onClick={() => {
                      const summary = Object.entries(values)
                        .map(([key, v]) => `${labels[key]} ${formatZar(Number(v))}`)
                        .join(", ");
                      dispatchFillIntent(
                        `Compare my existing quote (${summary}) against available options and highlight any extra fees or excess.`,
                      );
                      close();
                    }}
                  >
                    Compare against current rates
                  </button>
                  <button
                    type="button"
                    className="min-h-11 px-2 text-ink-muted hover:text-ink"
                    onClick={() => {
                      save({});
                      confirm([]);
                      origin({});
                    }}
                  >
                    Clear reviewed amounts
                  </button>
                </div>
              </div>
            )}
          </div>
        </Sheet>
      )}
    </Drop.Provider>
  );
}
