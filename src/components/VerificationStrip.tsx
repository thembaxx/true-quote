"use client";

import { CheckCircle, Warning, WarningCircle } from "@phosphor-icons/react";
import type { VerificationReport } from "@/lib/verify/grounding";

const MAX_LISTED = 3;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** Shows whether the figures on screen came from a tool result, once the turn has finished. */
export function VerificationStrip({ report }: { report: VerificationReport }) {
  const { ok, figures, traced, calls, errors, warnings } = report;
  const listed = [...errors, ...warnings].slice(0, MAX_LISTED);

  if (figures === 0 && listed.length === 0) return null;

  const clean = ok && warnings.length === 0;
  const Icon = clean ? CheckCircle : ok ? Warning : WarningCircle;

  const headline = ok ? "Every figure traces to a rate table." : "This comparison is unverified.";
  const detail = ok
    ? `${plural(traced, "figure")} checked against ${plural(calls, "tool result")}.`
    : `${plural(errors.length, "figure")} ${errors.length === 1 ? "does not match" : "do not match"} the rate tables. Do not lock a quote until they do.`;

  return (
    <aside
      aria-label="Rate table check"
      className={`flex flex-col gap-2.5 border p-3 ${
        clean ? "border-accent/30 bg-accent-soft/70" : "border-warn/40 bg-warn-soft/80"
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden
          className={`grid size-7 shrink-0 place-items-center border ${
            clean ? "border-accent/40 text-accent" : "border-warn/50 text-warn"
          }`}
        >
          <Icon className="size-4" />
        </span>
        <div className="flex flex-col gap-1">
          <p className={`eyebrow ${clean ? "text-accent" : "text-warn"}`}>Rate table check</p>
          <p className="text-meta">
            <span className="font-semibold text-ink">{headline}</span>{" "}
            <span className="text-ink-muted">{detail}</span>
          </p>
        </div>
      </div>

      {listed.length > 0 && (
        <ul className="ml-9 flex list-disc flex-col gap-0.5 text-caption text-ink-muted">
          {listed.map((finding) => (
            <li key={`${finding.element}-${finding.code}-${finding.message}`}>{finding.message}</li>
          ))}
          {errors.length + warnings.length > MAX_LISTED && (
            <li>{`${errors.length + warnings.length - MAX_LISTED} more not shown`}</li>
          )}
        </ul>
      )}
    </aside>
  );
}