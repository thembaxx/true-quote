// Prints the three signals the plan is judged on, from the local event log.
// Run with `npm run signals`, or `npm run signals -- --reset` to clear it.

import "./lib/alias-hooks.mjs";
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const { summarise } = await import("../src/lib/events.ts");

const FILE = join(process.cwd(), ".data", "events.jsonl");

const pct = (value) => `${(value * 100).toFixed(1)}%`;
const duration = (ms) =>
  ms === null ? "not measured yet" : ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}s`;

async function readEvents() {
  try {
    const raw = await readFile(FILE, "utf8");
    return raw
      .split("\n")
      .flatMap((line) => {
        if (!line.trim()) return [];
        try {
          return [JSON.parse(line)];
        } catch {
          return [];
        }
      });
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

export async function run() {
  if (process.argv.includes("--reset")) {
    await rm(FILE, { force: true });
    console.log("signals log cleared");
    return { failed: 0, total: 0 };
  }

  const events = await readEvents();
  const signals = summarise(events);

  console.log("signals from .data/events.jsonl");

  if (signals.turns === 0) {
    console.log("  No turns recorded yet. Ask one question in the app, then run npm run signals.");
    return { failed: 0, total: 0 };
  }

  console.log(
    `  revert rate         ${pct(signals.revertRate)}  (${signals.unverifiedTurns} of ${signals.turns} turns failed the rate table check)`,
  );
  console.log(
    `  time to decision    ${duration(signals.medianDecisionMs)}  (median from evidence to locked quote, ${signals.locks} locks)`,
  );
  console.log(
    `  kill rate           ${pct(signals.killRate)}  (${signals.unverifiedTurns} failed turns, ${signals.locksFromUnverifiedTurns} locks taken from them)`,
  );
  console.log(
    `  locks ${signals.locks}  binds ${signals.binds}  unverified turns ${signals.unverifiedTurns}`,
  );

  return { failed: 0, total: 0 };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
