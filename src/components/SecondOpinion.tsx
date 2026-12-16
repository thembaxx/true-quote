"use client";
import { useState } from "react";
import type { Candidate } from "@/lib/import-quote";
import { downloadText } from "@/lib/desk-export";
export default function SecondOpinion({
  pages,
  rows,
  preview,
}: {
  pages: string[];
  rows: Candidate[];
  preview: string;
}) {
  const [query, search] = useState("");
  const [draft, write] = useState("");
  const [notice, say] = useState("");
  const repeated = rows.filter(
    (r, i) =>
      (r.occurrences ?? 1) > 1 ||
      rows.slice(0, i).some((p) => p.label === r.label && Number(p.amount) === Number(r.amount)),
  );
  const conflicts = [
    ...new Set(
      rows
        .filter((r) =>
          rows.some((p) => p.label === r.label && Number(p.amount) !== Number(r.amount)),
        )
        .map((r) => r.label),
    ),
  ];
  const dates = pages.flatMap((text, i) =>
    [
      ...text.matchAll(
        /\b(?:renewal|expires?|expiry|effective|commencement|valid until|start date)(?:\s+date)?\s*[:\-]?\s*(?:\d{1,4}[./-]\d{1,2}[./-]\d{2,4}|\d{1,2}\s+[a-z]{3,9}\s+\d{4})\b/gi,
      ),
    ]
      .slice(0, 8)
      .map((m) => ({ page: i + 1, text: m[0] })),
  );
  const term = query.trim().toLowerCase();
  const hits = term
    ? pages
        .flatMap((text, i) => {
          const out: { page: number; before: string; match: string; after: string }[] = [];
          const lower = text.toLowerCase();
          for (
            let at = lower.indexOf(term);
            at >= 0 && out.length < 25;
            at = lower.indexOf(term, at + term.length)
          ) {
            out.push({
              page: i + 1,
              before: text.slice(Math.max(0, at - 65), at),
              match: text.slice(at, at + term.length),
              after: text.slice(at + term.length, at + term.length + 65),
            });
          }
          return out;
        })
        .slice(0, 25)
    : [];
  const questions = [
    ...conflicts.map((l) => "Which of the different amounts shown for " + l + " applies to me?"),
    ...(repeated.length
      ? ["Do the repeated amounts refer to a single charge or separate charges?"]
      : []),
    rows.some((r) => /premium|excess/.test(r.label))
      ? "Which claims are excluded? Could you quote an alternative excess and the resulting premium?"
      : "Please itemise all recurring and once-off charges.",
    ...(rows.some((r) => /loan|repayment|instalment|service fee/.test(r.label))
      ? ["Please provide the full repayment schedule and early settlement terms."]
      : []),
    ...(rows.some((r) => /contribution|co-payment/.test(r.label))
      ? ["Which networks, waiting periods and co-payments apply?"]
      : []),
    "When do the terms expire, and what would cancellation cost?",
    "Can you offer a lower total cost without reducing the benefits? Please explain any trade-offs in writing.",
  ];
  const action = "min-h-11 text-left font-medium text-accent";
  return (
    <details className="space-y-3 border-t border-line">
      <summary className={action}>Second opinion · search and review</summary>
      <p className="text-catch">
        Check the original document. A missed label does not establish that a fee or exclusion is
        absent.
      </p>
      <p>
        {pages.length} pages read · {rows.length} labelled amounts ·{" "}
        {rows.filter((r) => r.source === "Scan").length} from scans
      </p>
      {conflicts.length > 0 && (
        <p className="text-catch">
          Different figures for {conflicts.join(", ")}. Confirm which applies.
        </p>
      )}
      {repeated.length > 0 && (
        <p>
          Repeated labels and amounts · {[...new Set(repeated.map((r) => r.label))].join(", ")}.
          Check before counting them twice.
        </p>
      )}
      {dates.length > 0 && (
        <div>
          <strong>Dates to confirm</strong>
          {dates.map((d, i) => (
            <p key={i}>
              Page {d.page} · {d.text}
            </p>
          ))}
        </div>
      )}
      <label className="block">
        Search document text
        <input
          type="search"
          maxLength={100}
          value={query}
          className="block min-h-11 w-full rounded-input border border-line-strong bg-shell px-2"
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {term && (
        <div className="max-h-64 overflow-y-auto">
          <p role="status">
            {hits.length === 25 ? "First 25" : hits.length} matches in extracted text
          </p>
          {hits.map((h, i) => (
            <p key={i} className="border-t border-line py-2 wrap-anywhere">
              {preview ? (
                <a
                  className="inline-flex min-h-11 items-center text-accent underline"
                  href={preview + "#page=" + h.page}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Page {h.page}
                </a>
              ) : (
                "Page " + h.page
              )}{" "}
              · {h.before}
              <mark>{h.match}</mark>
              {h.after}
            </p>
          ))}
        </div>
      )}
      <button
        className={action}
        type="button"
        onClick={() =>
          write(
            "Hello, please help me check the terms of my quote.\n\n" +
              questions.map((q, i) => i + 1 + ". " + q).join("\n") +
              "\n\nThank you.",
          )
        }
      >
        {draft ? "Reset provider questions" : "Draft questions for the provider"}
      </button>
      {draft && (
        <>
          <label className="block">
            Editable draft · nothing is sent
            <textarea
              rows={8}
              className="block w-full rounded-input border border-line-strong bg-shell p-2"
              value={draft}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button
            className={action}
            type="button"
            onClick={() => {
              try {
                downloadText("provider-questions.txt", "text/plain", draft);
                say("Check your downloads.");
              } catch {
                say("Copy the text above.");
              }
            }}
          >
            Download questions
          </button>
          <p role="status">{notice}</p>
        </>
      )}
    </details>
  );
}
