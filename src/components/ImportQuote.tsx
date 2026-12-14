"use client";
import { useState } from "react";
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
  async function read(file: File) {
    setRows([]);
    setReading(true);
    setNote("Reading on this device…");
    try {
      const found = await readQuoteFile(file);
      setRows(found);
      setNote(
        found.length
          ? "Check each amount against the original before using it."
          : "No labelled amounts found. Enter them below or try a text PDF.",
      );
    } catch {
      setNote(
        "Could not read that file. Use an unlocked text PDF up to 30 pages, TXT or CSV under 5 MB, or enter your amounts below.",
      );
    } finally {
      setReading(false);
    }
  }
  return (
    <details>
      <summary className="cursor-pointer min-h-11 py-2 font-medium text-accent">
        Import an existing quote
      </summary>
      <p>
        Text PDF, TXT or CSV up to 5 MB. Your document stays on this device. Scans need manual
        entry.
      </p>
      <input
        type="file"
        aria-label="Existing quote"
        className="my-2 min-h-11 w-full file:min-h-11 file:mr-2 file:text-accent"
        accept=".pdf,.txt,.csv"
        disabled={reading}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void read(file);
        }}
      />
      <p role="status">{note}</p>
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
              {label} · {formatZar(Number(amount))}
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
