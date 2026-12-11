// The scheduled ops audit: rate-table watcher plus journal auditor in one
// read-only pass. Run with `pnpm ops:audit` (human report) or
// `pnpm ops:audit --json` (the report as data, for cron or CI).
// `--now=yyyy-mm-dd` previews a future date, like scripts/rate-cards.mjs.
//
// Read-only by construction: it reads the rate datasets, the turn journal
// and the event log, prints a report, and exits. It never writes a data
// file, never fills in a rate figure, and the report carries no turn
// content beyond ids and counts (see src/lib/ops-audit.ts). Exit 1 on a
// breach (stale rate row, lock from a failed turn, journal pair that
// cannot both be true), else 0; a bad argument exits 2.
//
// Scheduling: .github/workflows/ops-audit.yml runs this weekly against
// the repo, which covers the rate half. The journal half only sees turns
// where the store lives, so run it on the operator host against DATA_DIR
// for the journal findings to mean anything. See plans/022.

import "./lib/alias-hooks.mjs";
import { fileURLToPath, pathToFileURL } from "node:url";

const { collectRows } = await import("./rate-cards.mjs");
const { buildOpsReport, formatOpsReport } = await import("../src/lib/ops-audit.ts");
const { store } = await import("../src/lib/db.ts");
const { readTurnsFrom } = await import("../src/lib/runs.ts");
const { readEvents } = await import("../src/lib/event-store.ts");
const { dataDir } = await import("../src/lib/data-dir.ts");

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function parseArgs(argv) {
  let now = new Date();
  let json = false;
  for (const arg of argv) {
    if (arg === "--json") json = true;
    else if (arg.startsWith("--now=")) {
      const value = arg.slice("--now=".length);
      const parsed = DAY.test(value) ? new Date(`${value}T00:00:00Z`) : null;
      if (!parsed || Number.isNaN(parsed.getTime())) {
        throw new Error(`--now needs a yyyy-mm-dd date, got "${value}"`);
      }
      now = parsed;
    } else {
      throw new Error(`unknown argument "${arg}" (use --now=yyyy-mm-dd and/or --json)`);
    }
  }
  return { now, json };
}

/** The store this pass read, named in the report header the way signals does. */
export function storePath() {
  return dataDir();
}

export async function run(argv = process.argv.slice(2)) {
  const { now, json } = parseArgs(argv);
  const rates = collectRows(now);
  const turns = readTurnsFrom(store());
  const events = await readEvents();
  const report = buildOpsReport({ now, rates, turns, events });
  if (json) {
    console.log(JSON.stringify({ store: storePath(), ...report }, null, 2));
  } else {
    console.log(`ops audit from ${storePath()}`);
    console.log("");
    console.log(formatOpsReport(report));
  }
  return { failed: report.exitCode, total: report.findings.length, report };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  let result;
  try {
    result = await run();
  } catch (error) {
    console.error(`ops-audit: ${error.message}`);
    process.exit(2);
  }
  process.exit(result.report.exitCode);
}
