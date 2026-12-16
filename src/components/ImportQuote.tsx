"use client";
import { useReading } from "./ReadingPreferences";
import { signal } from "@/lib/quality";
import { FilePdf, SpinnerGap } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { readQuoteFile, type Candidate } from "@/lib/import-quote";
import { readRand } from "@/lib/entry-values";
import { formatZar } from "@/lib/engine/money";

export function ImportQuote({
  embedded = false,
  initialFile,
  apply,
  charges,
}: {
  embedded?: boolean;
  initialFile?: File | null;
  apply: (key: string, value: string) => void;
  charges: string[];
}) {
  const [note, setNote] = useState("");
  const { lite } = useReading();
  const [held, hold] = useState<File | null>(null);
  const [reading, setReading] = useState(false);
  const [rows, setRows] = useState<Candidate[]>([]);
  const [edits, edit] = useState<Record<number, string>>({});
  const [preview, setPreview] = useState("");
  const [applied, setApplied] = useState<Record<string, number>>({});
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const read = useCallback(
    async function read(file: File, approved = false) {
      hold(null);
      active.current?.abort();
      edit({});
      setApplied({});
      setPreview("");
      const abort = new AbortController();
      active.current = abort;
      setRows([]);
      setReading(true);
      setNote("Reading on this device…");
      try {
        const found = await readQuoteFile(
          file,
          (msg) => {
            if (!abort.signal.aborted) setNote(msg);
          },
          abort.signal,
          !lite || approved,
        );
        if (abort.signal.aborted) return;
        if (found.length && /\.pdf$/i.test(file.name))
          setPreview(URL.createObjectURL(new Blob([file], { type: "application/pdf" })));
        setRows(found);
        setNote(
          found.length
            ? "Check each amount against the original before using it."
            : "No labelled amounts found. Enter them below or try a clearer scan.",
        );
      } catch (error) {
        if (abort.signal.aborted) return;
        if (error instanceof Error && error.message === "scan-permission") {
          hold(file);
          setNote(
            "This PDF needs the English scan reader. You can enter the amounts manually instead.",
          );
          return;
        }
        setNote(
          "Could not read that file. Use an unlocked PDF up to 30 pages, TXT or CSV under 5 MB, or enter your amounts below.",
        );
      } finally {
        if (!abort.signal.aborted) setReading(false);
      }
    },
    [lite],
  );
  useEffect(() => {
    if (!initialFile) return;
    const task = requestAnimationFrame(() => void read(initialFile));
    return () => cancelAnimationFrame(task);
  }, [initialFile, read]);
  return (
    <details
      open={initialFile !== undefined ? true : undefined}
      onToggle={(e) => {
        if (!e.currentTarget.open) {
          hold(null);
          active.current?.abort();
          setReading(false);
          setPreview("");
          setRows([]);
          edit({});
          setNote("");
        } else if (initialFile && active.current?.signal.aborted) void read(initialFile);
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (embedded) return;
        e.currentTarget.open = true;
        const file = e.dataTransfer.files[0];
        if (file) void read(file);
      }}
      onPaste={(e) => {
        const file = e.clipboardData.files[0];
        if (file) {
          e.preventDefault();
          if (embedded) return;
          e.currentTarget.open = true;
          void read(file);
        }
      }}
      className="review-disclosure my-2 rounded-input bg-inset px-3 open:pb-3"
    >
      <summary className="cursor-pointer min-h-11 py-2 font-medium text-accent">
        <FilePdf className="size-5 shrink-0" aria-hidden />
        <span>Import an existing quote</span>
      </summary>
      <p>
        Choose, drop or paste a PDF, TXT or CSV up to 5 MB. Scans download an English reader on
        demand (about 7 MB). Your document stays on this device. Check the digits against the
        original.
      </p>
      {!embedded && (
        <input
          type="file"
          aria-label="Existing quote"
          className="my-3 min-h-11 w-full file:min-h-11 file:mr-3 file:rounded-control file:bg-shell file:px-3 file:font-medium file:text-accent"
          accept=".pdf,.txt,.csv"
          disabled={reading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void read(file);
          }}
        />
      )}
      <div className="flex items-center gap-3 text-body">
        {reading && (
          <SpinnerGap aria-hidden className="size-5 motion-safe:animate-spin text-accent" />
        )}
        <p role="status" className="flex-1">
          {note}
        </p>
        {reading && (
          <button
            type="button"
            className="min-h-11 text-accent"
            onClick={() => {
              active.current?.abort();
              setReading(false);
              setNote("Import cancelled.");
            }}
          >
            Cancel
          </button>
        )}
      </div>
      {held && (
        <button
          type="button"
          className="min-h-11 text-accent"
          onClick={() => void read(held, true)}
        >
          Download reader and scan · about 7 MB
        </button>
      )}
      {rows.map(({ label, amount, page, source, excerpt }, index) => {
        const input = edits[index] ?? amount;
        const parsed = readRand(input);
        const conflict = rows.some(
          (row) => row.label === label && Number(row.amount) !== Number(amount),
        );
        const key =
          (
            {
              excess: "excessZar",
              "initiation fee": "initiationFeeZar",
              "monthly service fee": "monthlyServiceFeeZar",
              "gp co-payment": "gpCopayZar",
            } as Record<string, string>
          )[label] ?? "baseline";
        return (
          <div
            key={index}
            className="flex flex-wrap items-center justify-between gap-2 border-b border-line"
          >
            <span>
              {preview ? (
                <a
                  href={preview + "#page=" + page}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-accent underline"
                >
                  {source} · Page {page}
                </a>
              ) : (
                source
              )}{" "}
              · <span className="capitalize">{label}</span> ·{" "}
              <strong className="tabular-nums">{formatZar(Number(amount))}</strong>
            </span>
            {excerpt && (
              <details className="w-full">
                <summary className="min-h-11 cursor-pointer py-2 font-medium text-accent">
                  Show source passage · Page {page}
                </summary>
                {source === "Scan" && (
                  <p className="text-catch">
                    Machine reading can miss digits. Check the original page.
                  </p>
                )}
                <blockquote className="border-l-2 border-line-strong pl-3 whitespace-pre-wrap wrap-anywhere">
                  {excerpt.before}
                  <mark className="bg-accent-soft font-semibold text-ink">{excerpt.match}</mark>
                  {excerpt.after}
                </blockquote>
                {input !== amount && (
                  <p>Edited locally. The highlighted passage shows the original reading.</p>
                )}
              </details>
            )}
            {conflict && (
              <p className="w-full text-catch">
                Different amounts found for this charge. Check which applies.
              </p>
            )}
            <label className="min-w-0 flex-1 basis-36 py-2">
              {input === amount ? "Confirm" : "Edited"} rand amount
              <input
                inputMode="decimal"
                aria-invalid={parsed === null}
                className="block min-h-11 w-full rounded-input border border-line-strong bg-shell px-2 tabular-nums"
                value={input}
                onChange={(e) => {
                  edit({ ...edits, [index]: e.target.value });
                  setApplied({ ...applied, [key]: -1 });
                }}
              />
            </label>
            {parsed === null ? (
              <p className="text-catch">Enter rand and up to two decimal places.</p>
            ) : key === "baseline" || charges.includes(key) ? (
              <button
                type="button"
                className="min-h-11 font-medium text-accent"
                onClick={() => {
                  if (source === "Scan")
                    signal(parsed === Number(amount) ? "scan-accepted" : "scan-corrected");
                  apply(key, String(parsed));
                  setApplied({ ...applied, [key]: index });
                  setNote(
                    "Applied " +
                      label +
                      (initialFile === undefined ? ". You can edit it below." : "."),
                  );
                }}
              >
                {applied[key] === index && <span className="confirmed inline-block">✓ </span>}
                {key === "baseline" ? "Use as current payment" : "Use as my limit"}
              </button>
            ) : (
              <span>No matching charge in these offers</span>
            )}
          </div>
        );
      })}
      {rows.length > 0 && (
        <button
          className="min-h-11 text-accent"
          type="button"
          onClick={() => {
            setRows([]);
            setPreview("");
            edit({});
            setNote("");
          }}
        >
          Discard extracted list
        </button>
      )}
    </details>
  );
}
