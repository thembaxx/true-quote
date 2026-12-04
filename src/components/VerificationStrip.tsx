"use client";

import { Warning, WarningCircle } from "@phosphor-icons/react";
import { motion } from "motion/react";
import type { VerificationReport } from "@/lib/verify/grounding";

const MAX_LISTED = 3;
const EASE = [0.32, 0.72, 0, 1] as const;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

/** Shows whether the figures on screen came from a tool result, once the turn has finished. */
export function VerificationStrip({ report }: { report: VerificationReport }) {
  const { ok, figures, traced, calls, errors, warnings } = report;
  const unique = [
    ...new Map(
      [...errors, ...warnings].map((finding) => [`${finding.code}\u0000${finding.message}`, finding]),
    ).values(),
  ];
  const listed = unique.slice(0, MAX_LISTED);
  const hidden = unique.length - listed.length;

  if (figures === 0 && listed.length === 0) return null;

  const clean = ok && warnings.length === 0;
  const headline = ok ? "Every figure traces to a rate table." : "This comparison is unverified.";
  const detail = ok
    ? `${plural(traced, "figure")} checked against ${plural(calls, "tool result")}.`
    : `${plural(errors.length, "figure")} ${errors.length === 1 ? "does not match" : "do not match"} the rate tables. Do not lock a quote until they do.`;

  return (
    <motion.aside
      aria-label="Rate table check"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE }}
      className={`relative flex flex-col gap-2.5 overflow-hidden rounded-2xl border p-3.5 ${
        clean ? "border-verify/30 bg-verify-soft/60" : "border-warn/40 bg-warn-soft/70"
      }`}
    >
      <motion.span
        aria-hidden
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.5, ease: EASE, delay: 0.1 }}
        className={`absolute inset-x-0 top-0 h-[2px] origin-left ${
          clean ? "bg-verify/50" : "bg-warn/55"
        }`}
      />

      <div className="flex items-start gap-2.5">
        <span
          aria-hidden
          className={`grid size-7 shrink-0 place-items-center rounded-control border ${
            clean ? "border-verify/40 text-verify" : "border-warn/50 text-warn"
          }`}
        >
          {clean ? (
            <svg viewBox="0 0 20 20" fill="none" className="size-4">
              <motion.path
                d="M4.5 10.4l3.3 3.3 7.7-7.5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.36, ease: EASE, delay: 0.18 }}
              />
            </svg>
          ) : ok ? (
            <Warning className="size-4" />
          ) : (
            <WarningCircle className="size-4" weight="fill" />
          )}
        </span>
        <div className="flex flex-col gap-1">
          <p className={`eyebrow ${clean ? "text-verify" : "text-warn"}`}>Rate table check</p>
          <p className="text-control">
            <span className="font-semibold text-ink">{headline}</span>{" "}
            <span className="text-ink-muted">{detail}</span>
          </p>
        </div>
      </div>

      {listed.length > 0 && (
        <ul className="ml-9 flex list-disc flex-col gap-0.5 text-meta text-ink-muted">
          {listed.map((finding, index) => (
            <motion.li
              key={`${finding.element}-${finding.code}-${finding.message}`}
              initial={{ opacity: 0, x: -3 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.2, delay: 0.2 + index * 0.05 }}
            >
              {finding.message}
            </motion.li>
          ))}
          {hidden > 0 && <li>{`${hidden} more not shown`}</li>}
        </ul>
      )}
    </motion.aside>
  );
}
