"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { Camera } from "@phosphor-icons/react/dist/csr/Camera";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { FilePlus } from "@phosphor-icons/react/dist/csr/FilePlus";
import { LockSimple } from "@phosphor-icons/react/dist/csr/LockSimple";
import { CheckCircle } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { Button } from "./ui/Button";
import { Sheet } from "./ui/Sheet";
import { formatZar, toCents, toZar } from "@/lib/engine/money";
import { readRand } from "@/lib/entry-values";
import { parseQuoteText, type Candidate } from "@/lib/import-quote";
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
  openText: (text: string) => void;
  values: Record<string, string>;
}>({ open: () => {}, openText: () => {}, values: {} });
export function useQuoteDrop() {
  return useContext(Drop);
}
const PASTE_KEYS: Record<string, string> = {
  excess: "excessZar",
  "initiation fee": "initiationFeeZar",
  "monthly fee": "monthlyFeeZar",
  "monthly service fee": "monthlyServiceFeeZar",
  "service fee": "monthlyServiceFeeZar",
  "gp co-payment": "gpCopayZar",
};
function fileIdentity(file: File): string {
  return [file.name, file.size, file.lastModified].join(":");
}
export function QuoteDrop({ children }: { children: ReactNode }) {
  const [files, set] = useState<File[] | undefined>();
  const [current, select] = useState(0);
  const [message, notify] = useState("");
  const [confirmed, confirm] = useState<Record<string, string>[]>([]);
  const [names, rename] = useState<string[]>([]);
  const [origins, origin] = useState<Record<string, File>>({});
  const [status, setStatus] = useState<Record<string, "reading" | "done" | "failed">>({});
  const [retry, setRetry] = useState<Record<string, number>>({});
  const [pastedText, setPastedText] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteRows, setPasteRows] = useState<Candidate[]>([]);
  const [pasteEdits, setPasteEdits] = useState<Record<number, string>>({});
  const [pasteApplied, setPasteApplied] = useState<Record<string, number>>({});
  const [pasteNote, setPasteNote] = useState("");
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
  function openText(text: string) {
    if (files === undefined) set([]);
    setPastedText(text);
    setPasteOpen(true);
    const rows = parseQuoteText(text);
    setPasteRows(rows);
    setPasteEdits({});
    setPasteApplied({});
    setPasteNote(
      rows.length
        ? "Check each amount against your quote before using it."
        : "No labelled amounts found. Check the paste or enter amounts manually.",
    );
  }
  function readPaste() {
    const rows = parseQuoteText(pastedText);
    setPasteRows(rows);
    setPasteEdits({});
    setPasteApplied({});
    setPasteNote(
      rows.length
        ? "Check each amount against your quote before using it."
        : "No labelled amounts found. Check the paste or enter amounts manually.",
    );
  }
  function clearPaste() {
    setPastedText("");
    setPasteRows([]);
    setPasteEdits({});
    setPasteApplied({});
    setPasteNote("");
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
    setStatus({});
    setRetry({});
    clearPaste();
    setPasteOpen(false);
  };
  const file = files?.[current] ?? null;
  return (
    <Drop.Provider value={{ open, openText, values }}>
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
              <div className="flex flex-col gap-2">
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
                    accept=".pdf,.txt,.csv,.png,.jpg,.jpeg,.webp"
                    aria-label="Existing quote"
                    onChange={(e) => {
                      if (e.target.files?.length) open(Array.from(e.target.files));
                      e.target.value = "";
                    }}
                  />
                </label>
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 self-start rounded-control px-1 text-callout font-medium text-ink underline-offset-4 [@media(hover:hover)_and_(pointer:fine)]:hover:underline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
                  <Camera aria-hidden className="size-5" />
                  Take a photo of a quote
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    aria-label="Take a photo of a quote"
                    onChange={(e) => {
                      if (e.target.files?.length) open(Array.from(e.target.files).slice(0, 1));
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
            )}
            <div className="rounded-input border border-line bg-inset px-3 py-1">
              <button
                type="button"
                aria-expanded={pasteOpen}
                className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-callout font-medium text-ink"
                onClick={() => setPasteOpen((value) => !value)}
              >
                Paste a quote or email
                <span aria-hidden className="text-ink-muted">
                  {pasteOpen ? "Hide" : "Show"}
                </span>
              </button>
              {pasteOpen && (
                <div className="flex flex-col gap-2 pb-3">
                  <label htmlFor="quote-paste-text" className="text-callout text-ink-muted">
                    Paste a quote, policy or statement. It is read on this device and not saved.
                  </label>
                  <textarea
                    id="quote-paste-text"
                    rows={4}
                    value={pastedText}
                    onChange={(event) => setPastedText(event.target.value)}
                    placeholder="Paste the amounts from the quote or email"
                    className="w-full rounded-input border border-line-strong bg-shell p-3 text-body text-ink outline-none placeholder:text-ink-muted focus-visible:border-accent focus-visible:outline-2 focus-visible:outline-accent"
                  />
                  <button
                    type="button"
                    disabled={!pastedText.trim()}
                    className="min-h-11 self-start rounded-full bg-accent-fill px-4 font-semibold text-on-accent disabled:bg-muted disabled:text-ink-subtle"
                    onClick={readPaste}
                  >
                    Check pasted amounts
                  </button>
                  {pasteNote && <p role="status">{pasteNote}</p>}
                </div>
              )}
            </div>
            {pasteRows.length > 0 && (
              <section className="space-y-3 border-y border-line py-3">
                <h3 className="text-title-3 font-semibold">
                  Check these details against your quote
                </h3>
                {pasteRows.map(({ label, amount }, index) => {
                  const input = pasteEdits[index] ?? amount;
                  const parsed = readRand(input);
                  const key = PASTE_KEYS[label] ?? "baseline";
                  const applied = pasteApplied[key] === index;
                  return (
                    <div
                      key={index}
                      className="flex flex-col gap-2 border-b border-line pb-3 last:border-b-0 last:pb-0"
                    >
                      <p>
                        <span className="capitalize">{label}</span>,{" "}
                        <strong className="tabular-nums">{formatZar(Number(amount))}</strong>
                      </p>
                      <label className="text-callout text-ink-muted">
                        Confirm rand amount for {label}
                        <input
                          inputMode="decimal"
                          aria-invalid={parsed === null}
                          className="mt-1 block min-h-12 w-full rounded-input border border-line-strong bg-shell px-3 text-body tabular-nums focus:border-accent focus:outline-2 focus:outline-accent"
                          value={input}
                          onChange={(event) =>
                            setPasteEdits((old) => ({ ...old, [index]: event.target.value }))
                          }
                        />
                      </label>
                      {parsed === null ? (
                        <p className="text-catch">
                          Enter rand and up to two decimal places before using it.
                        </p>
                      ) : (
                        <button
                          type="button"
                          className="min-h-11 self-start font-medium text-ink"
                          onClick={() => {
                            save((old) => ({ ...old, [key]: String(parsed) }));
                            setPasteApplied((old) => ({ ...old, [key]: index }));
                            setPasteNote(
                              "Using " + label + " " + formatZar(parsed) + " in your budget check.",
                            );
                          }}
                        >
                          {applied && (
                            <Check
                              aria-hidden
                              className="confirmed mr-1 inline-block size-4"
                              weight="bold"
                            />
                          )}
                          Use {labels[key]?.toLowerCase() ?? "amount"}
                        </button>
                      )}
                    </div>
                  );
                })}
                <button
                  type="button"
                  className="min-h-11 text-ink-muted hover:text-ink"
                  onClick={clearPaste}
                >
                  Dismiss pasted quote
                </button>
              </section>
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
            {files.map((f, i) => {
              const id = fileIdentity(f);
              const state = status[id];
              return (
                <div className="flex items-center gap-2" key={id}>
                  <button
                    type="button"
                    aria-pressed={current === i}
                    className="quote-file flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-control px-3 py-2 text-left aria-pressed:bg-inset aria-pressed:text-ink"
                    onClick={() => select(i)}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {i + 1}, {f.name}
                    </span>
                    {confirmed[i] ? (
                      <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-verify">
                        <CheckCircle aria-hidden className="size-4" /> Reviewed
                      </span>
                    ) : state === "reading" ? (
                      <span className="shrink-0 whitespace-nowrap text-ink-muted">Reading</span>
                    ) : state === "done" ? (
                      <span className="shrink-0 whitespace-nowrap text-verify">
                        Ready to review
                      </span>
                    ) : state === "failed" ? (
                      <span className="shrink-0 whitespace-nowrap text-catch">Could not read</span>
                    ) : null}
                  </button>
                  {state === "failed" && (
                    <button
                      type="button"
                      className="min-h-11 font-medium text-ink underline underline-offset-4"
                      aria-label={"Retry reading " + f.name}
                      onClick={() => {
                        select(i);
                        setStatus((old) => ({ ...old, [id]: "reading" }));
                        setRetry((old) => ({ ...old, [id]: (old[id] ?? 0) + 1 }));
                      }}
                    >
                      Retry
                    </button>
                  )}
                  <button
                    type="button"
                    className="min-h-11 text-catch"
                    aria-label={"Remove " + f.name}
                    onClick={() => {
                      notify("");
                      set(files.filter((t) => t !== f));
                      confirm(confirmed.filter((_, j) => j !== i));
                      rename(names.filter((_, j) => j !== i));
                      select(
                        i < current
                          ? current - 1
                          : Math.min(current, Math.max(0, files.length - 2)),
                      );
                      save(
                        Object.fromEntries(
                          Object.entries(values).filter(([k]) => origins[k] !== f),
                        ),
                      );
                      origin(
                        Object.fromEntries(Object.entries(origins).filter(([, t]) => t !== f)),
                      );
                    }}
                  >
                    Remove
                  </button>
                </div>
              );
            })}
            {file && (
              <Review
                key={JSON.stringify([
                  file.name,
                  file.lastModified,
                  file.size,
                  retry[fileIdentity(file)] ?? 0,
                ])}
                initialFile={file}
                charges={keys}
                embedded
                onStatus={(next) => setStatus((old) => ({ ...old, [fileIdentity(file)]: next }))}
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
                      setPasteApplied({});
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
