"use client";
import { FilePdf, SpinnerGap } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { readQuoteFile, type quoteAmounts } from "@/lib/import-quote";
import { formatZar } from "@/lib/engine/money";

export function ImportQuote({
  apply,
  charges,
}: {
  apply: (key: string, value: string) => void;
  charges: string[];
}) {
  const [note, setNote] = useState("");
  const [reading, setReading] = useState(false);
  const [rows, setRows] = useState<ReturnType<typeof quoteAmounts>>([]);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  async function read(file: File) {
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
      );
      if (abort.signal.aborted) return;
      setRows(found);
      setNote(
        found.length
          ? "Check each amount against the original before using it."
          : "No labelled amounts found. Enter them below or try a clearer scan.",
      );
    } catch {
      if (abort.signal.aborted) return;
      setNote(
        "Could not read that file. Use an unlocked PDF up to 30 pages, TXT or CSV under 5 MB, or enter your amounts below.",
      );
    } finally {
      if (!abort.signal.aborted) setReading(false);
    }
  }
  return (
    <details className="review-disclosure my-2 rounded-input bg-inset px-3 open:pb-3">
      <summary className="cursor-pointer min-h-11 py-2 font-medium text-accent">
        <FilePdf className="size-5 shrink-0" aria-hidden />
        <span>Import an existing quote</span>
      </summary>
      <p>
        PDF, TXT or CSV up to 5 MB. Scans use an English text reader downloaded on demand. Your
        document stays on this device. Check the digits against the original.
      </p>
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
      {rows.map(({ label, amount }) => {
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
            key={label + amount}
            className="flex flex-wrap items-center justify-between gap-2 border-b border-line"
          >
            <span>
              <span className="capitalize">{label}</span> ·{" "}
              <strong className="tabular-nums">{formatZar(Number(amount))}</strong>
            </span>
            {key === "baseline" || charges.includes(key) ? (
              <button
                type="button"
                className="min-h-11 font-medium text-accent"
                onClick={() => {
                  apply(key, amount);
                  setNote("Applied " + label + ". You can edit it below.");
                }}
              >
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
            setNote("");
          }}
        >
          Discard extracted list
        </button>
      )}
    </details>
  );
}
