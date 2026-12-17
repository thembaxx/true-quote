#!/usr/bin/env node
// Internal rate-refresh review tool (brainstorm improvement 11).
//
// Prints every rate dataset row with its freshness state, the date it lapses,
// the publisher and the source URL, grouped by category and ordered by the
// row that lapses first. The operator can see what needs re-sourcing next
// without opening the data modules.
//
// Usage:
//   node scripts/refresh-review.mjs [--json] [--as-of YYYY-MM-DD] [--group medical]
//
// Read-only. No network, no model. Exits non-zero when any row is stale so it
// can be used as a scheduled reminder.
import "./lib/alias-hooks.mjs";
import { collectRows } from "./rate-cards.mjs";

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const asOfIndex = args.indexOf("--as-of");
const groupIndex = args.indexOf("--group");
const now = asOfIndex >= 0 ? new Date(`${args[asOfIndex + 1]}T00:00:00Z`) : new Date();
const group = groupIndex >= 0 ? args[groupIndex + 1] : undefined;

if (Number.isNaN(now.getTime())) {
  console.error("refresh-review: --as-of needs a YYYY-MM-DD date");
  process.exit(2);
}

const rows = collectRows(now).filter(
  (row) => !group || row.group.toLowerCase().includes(group.toLowerCase()),
);
const stale = rows.filter((row) => row.status === "stale").length;
const due = rows.filter((row) => row.status === "due-soon").length;

if (asJson) {
  console.log(
    JSON.stringify(
      {
        asOf: now.toISOString(),
        summary: { total: rows.length, stale, dueSoon: due, current: rows.length - stale - due },
        rows: rows.map((row) => ({
          group: row.group,
          label: row.label,
          kind: row.kind,
          status: row.status,
          staleFrom: row.staleFrom,
          daysUntilStale: row.daysUntilStale,
          effectiveFrom: row.effectiveFrom,
          rateCardVersion: row.rateCardVersion,
          sourceUrl: row.sourceUrl,
        })),
      },
      null,
      2,
    ),
  );
} else {
  console.log(
    `Rate freshness as of ${now.toISOString().slice(0, 10)}: ${stale} stale, ${due} due soon, ${rows.length - stale - due} current`,
  );
  let lastGroup = "";
  for (const row of rows) {
    if (row.group !== lastGroup) {
      console.log(`\n[${row.group}]`);
      lastGroup = row.group;
    }
    const marker =
      row.status === "stale" ? "STALE   " : row.status === "due-soon" ? "DUE SOON" : "current ";
    const lapses = row.staleFrom ?? "unknown";
    const left =
      row.daysUntilStale !== null && row.status !== "stale"
        ? ` (in ${row.daysUntilStale} days)`
        : "";
    console.log(
      `${marker} ${row.label.padEnd(36)} lapses ${lapses}${left} | ${row.effectiveFrom} | ${row.sourceUrl ?? "indicative, no source URL"}`,
    );
  }
  console.log(
    "\nTo re-source: run scripts/pdf-extract.mjs against the publisher's PDF and load the candidate JSON as described there. Never invent a rate.",
  );
  if (stale > 0) {
    console.log("A stale row pauses its category at runtime (src/lib/freshness-guard.ts).");
  }
}

process.exit(stale > 0 ? 1 : 0);
