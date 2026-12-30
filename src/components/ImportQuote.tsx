"use client";
import { useReading } from "./ReadingPreferences";
import { signal } from "@/lib/quality";
import { Check } from "@phosphor-icons/react/dist/csr/Check";
import { FilePdf } from "@phosphor-icons/react/dist/csr/FilePdf";
import { SpinnerGap } from "@phosphor-icons/react/dist/csr/SpinnerGap";
import { useCallback, useEffect, useRef, useState } from "react";
import { readQuoteFile, type Candidate } from "@/lib/import-quote";
import { readRand } from "@/lib/entry-values";
import { formatZar } from "@/lib/engine/money";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Disclosure,
} from "./ui/Accordion";

import dynamic from "next/dynamic";
const SecondOpinion = dynamic(() => import("./SecondOpinion"));
const RedactPdf = dynamic(() => import("./RedactPdf"), {
  loading: () => <p role="status">Opening local editor…</p>,
});
export function ImportQuote({
  embedded = false,
  initialFile,
  apply,
  charges,
  onStatus,
}: {
  embedded?: boolean;
  initialFile?: File | null;
  apply: (key: string, value: string) => void;
  charges: string[];
  onStatus?: (status: "reading" | "done" | "failed") => void;
}) {
  const [masking, mask] = useState(false);
  const [open, setOpen] = useState(initialFile !== undefined);
  const [note, setNote] = useState("");
  const { lite } = useReading();
  const [held, hold] = useState<File | null>(null);
  const [reading, setReading] = useState(false);
  const [pages, capture] = useState<string[]>([]);
  const [rows, setRows] = useState<Candidate[]>([]);
  const [edits, edit] = useState<Record<number, string>>({});
  const [pdfSource, sourceFile] = useState<File | null>(null);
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
  // Parents pass a fresh status callback each render. Keep it in a ref so a
  // report rerender never makes `read` change identity and restart the file.
  const report = useRef(onStatus);
  useEffect(() => {
    report.current = onStatus;
  });
  const read = useCallback(
    async function read(file: File, approved = false) {
      hold(null);
      mask(false);
      active.current?.abort();
      edit({});
      setApplied({});
      sourceFile(null);
      setPreview("");
      const abort = new AbortController();
      active.current = abort;
      setRows([]);
      capture([]);
      if (/\.pdf$/i.test(file.name) && file.size <= 5 * 1024 * 1024) {
        sourceFile(file);
        setPreview(URL.createObjectURL(new Blob([file], { type: "application/pdf" })));
      }
      setReading(true);
      report.current?.("reading");
      setNote("Reading on this device…");
      try {
        const contents: string[] = [];
        const found = await readQuoteFile(
          file,
          (msg) => {
            if (!abort.signal.aborted) setNote(msg);
          },
          abort.signal,
          !lite || approved,
          (text, page) => {
            contents[page - 1] = text;
          },
        );
        if (abort.signal.aborted) return;
        capture(contents);
        setRows(found);
        report.current?.("done");
        setNote(
          found.length
            ? "Check each amount against the original before using it."
            : "No labelled amounts found. Enter them below or try a clearer scan.",
        );
      } catch (error) {
        if (abort.signal.aborted) return;
        report.current?.("failed");
        if (error instanceof Error && error.message === "scan-permission") {
          hold(file);
          setNote(
            "This PDF needs the English scan reader. You can enter the amounts manually instead.",
          );
          return;
        }
        setNote(
          "Could not read that file. Use an unlocked PDF up to 30 pages, a clear photo, TXT or CSV under 5 MB, or enter your amounts below.",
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
  const closeImport = () => {
    hold(null);
    active.current?.abort();
    setReading(false);
    sourceFile(null);
    setPreview("");
    setRows([]);
    capture([]);
    edit({});
    setNote("");
  };
  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) closeImport();
    else if (initialFile && active.current?.signal.aborted) void read(initialFile);
  };
  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (embedded) return;
        setOpen(true);
        const file = e.dataTransfer.files[0];
        if (file) void read(file);
      }}
      onPaste={(e) => {
        const file = e.clipboardData.files[0];
        if (file) {
          e.preventDefault();
          if (embedded) return;
          setOpen(true);
          void read(file);
        }
      }}
    >
      <Accordion
        type="single"
        collapsible
        value={open ? "import" : ""}
        onValueChange={(value) => changeOpen(Boolean(value))}
        className="review-disclosure my-2 rounded-input bg-inset px-3 text-body"
      >
        <AccordionItem value="import">
          <AccordionTrigger className="py-2 font-medium text-ink">
            <span className="flex items-center gap-2">
              <FilePdf className="size-5 shrink-0 text-ink-muted" aria-hidden />
              <span>{embedded ? "Check the amounts" : "Import an existing quote"}</span>
            </span>
          </AccordionTrigger>
          <AccordionContent className="pb-3">
            {!embedded && (
              <p>
                Choose, drop or paste a PDF, TXT, CSV or clear photo up to 5 MB. Scans and photos
                download an English reader on demand (about 7 MB). Your document stays on this
                device. Check the digits against the original.
              </p>
            )}
            {!embedded && (
              <input
                type="file"
                aria-label="Existing quote"
                className="my-3 min-h-11 w-full file:min-h-11 file:mr-3 file:rounded-control file:bg-shell file:px-3 file:font-medium file:text-ink"
                accept=".pdf,.txt,.csv,.png,.jpg,.jpeg,.webp"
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
                <SpinnerGap
                  aria-hidden
                  className="size-5 motion-safe:animate-spin text-ink-muted"
                />
              )}
              <p role="status" className="flex-1">
                {note}
              </p>
              {reading && (
                <button
                  type="button"
                  className="min-h-11 text-ink-muted hover:text-ink"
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
            {preview && !reading && (
              <>
                <button
                  type="button"
                  className="min-h-11 font-medium text-ink hover:underline"
                  aria-expanded={masking}
                  onClick={() => mask(!masking)}
                >
                  {masking ? "Close and discard masks" : "Redact a PDF copy"}
                </button>
                {masking && pdfSource && <RedactPdf key={preview} source={pdfSource} />}
              </>
            )}
            {pages.length > 0 && <SecondOpinion pages={pages} rows={rows} preview={preview} />}
            {held && (
              <button
                type="button"
                className="min-h-11 font-medium text-ink underline underline-offset-4"
                onClick={() => void read(held, true)}
              >
                Download reader and scan, about 7 MB
              </button>
            )}
            {rows.length > 0 && (
              <Disclosure
                label="Questions for the provider"
                className="border-t border-line"
                triggerClassName="py-2 font-medium text-ink"
                contentClassName="pb-0"
              >
                <p>
                  These prompts reflect the labels detected here. Other terms may appear elsewhere
                  in the document.
                </p>
                <ul className="list-disc space-y-2 pl-5">
                  {!rows.some((r) =>
                    /premium|repayment|instalment|contribution|payment per month/.test(r.label),
                  ) && <li>What is the full monthly payment including recurring fees?</li>}
                  {rows.some((r) => /premium|excess/.test(r.label)) && (
                    <li>Which claims are excluded and how much excess applies to each event?</li>
                  )}
                  {rows.some((r) =>
                    /repayment|instalment|initiation|service fee/.test(r.label),
                  ) && (
                    <li>
                      How much will I repay over the full term including interest, fees and required
                      cover?
                    </li>
                  )}
                  {rows.some((r) => /contribution|co-payment/.test(r.label)) && (
                    <li>Which providers are covered and when do co-payments apply?</li>
                  )}
                  {rows.some((r) =>
                    rows.some((t) => r.label === t.label && Number(r.amount) !== Number(t.amount)),
                  ) && <li>Which of the different amounts applies to my circumstances?</li>}
                  <li>When do these terms expire and which costs can change?</li>
                </ul>
              </Disclosure>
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
                    "monthly fee": "monthlyFeeZar",
                    "monthly service fee": "monthlyServiceFeeZar",
                    "gp co-payment": "gpCopayZar",
                  } as Record<string, string>
                )[label] ?? "baseline";
              const status = conflict
                ? { text: "Needs confirmation", tone: "text-catch" }
                : input !== amount
                  ? { text: "Edited locally", tone: "text-ink-muted" }
                  : source === "Scan"
                    ? { text: "Check against the original", tone: "text-catch" }
                    : { text: "Read from the document", tone: "text-ink-muted" };
              return (
                <div
                  key={index}
                  className="quote-amount flex flex-wrap items-center justify-between gap-2 border-b border-line py-3"
                >
                  <span>
                    {preview ? (
                      <a
                        href={preview + "#page=" + page}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4"
                      >
                        {source}, Page {page}
                      </a>
                    ) : (
                      source
                    )}{" "}
                    , <span className="capitalize">{label}</span>,{" "}
                    <strong className="tabular-nums">{formatZar(Number(amount))}</strong>
                  </span>
                  <span
                    className={`text-footnote font-semibold ${status.tone}`}
                    data-quote-status=""
                  >
                    {status.text}
                  </span>
                  {excerpt && (
                    <Disclosure
                      label={<>Show source passage, Page {page}</>}
                      className="w-full"
                      triggerClassName="py-2 font-medium text-ink"
                      contentClassName="pb-0"
                    >
                      {source === "Scan" && (
                        <p className="text-catch">
                          Machine reading can miss digits. Check the original page.
                        </p>
                      )}
                      <blockquote className="whitespace-pre-wrap wrap-anywhere">
                        {excerpt.before}
                        <mark className="rounded-xs bg-catch-soft px-0.5 font-semibold text-ink">
                          {excerpt.match}
                        </mark>
                        {excerpt.after}
                      </blockquote>
                      {input !== amount && (
                        <p>Edited locally. The highlighted passage shows the original reading.</p>
                      )}
                    </Disclosure>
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
                      className="mt-1 block min-h-12 w-full rounded-input border border-line-strong bg-shell px-3 text-body tabular-nums focus:border-accent focus:outline-2 focus:outline-accent"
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
                      className="min-h-11 font-medium text-ink"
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
                      {applied[key] === index && (
                        <Check
                          aria-hidden
                          className="confirmed inline-block size-4"
                          weight="bold"
                        />
                      )}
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
                className="min-h-11 text-ink-muted hover:text-ink"
                type="button"
                onClick={() => {
                  setRows([]);
                  capture([]);
                  setApplied({});
                  edit({});
                  setNote("");
                }}
              >
                Discard extracted list
              </button>
            )}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
