// Deterministic fast-path timing (plan 037 Stream B verification): posts
// priced-complete asks that the intent parser answers without any model
// call and records wall-clock median/p95. With --data-dir it also reports
// the journalled answer durations (path=deterministic turns) from that
// store, which is the same number the route records per turn.
//
// Honest scope: this measures server + loopback wall time. The plan's
// throttled-connection median (<2s on a real phone-class connection) still
// needs a throttled device/browser run by the operator; no number here
// claims to be that run. Deterministic turns need no model key, so the
// target server answers them even when unconfigured.
//
// Usage:
//   node scripts/fast-path-timing.mjs [--base-url <url>] [--repeat N] [--data-dir <path>]
// Exit codes: 0 all asked turns answered 200, 1 any failure, 2 usage.

import "./lib/alias-hooks.mjs";

const USAGE =
  "usage: node scripts/fast-path-timing.mjs [--base-url <url>] [--repeat N] [--data-dir <path>]";

const CORPUS = [
  "Compare medical aid for 2 adults and 2 children aged 7 and 9.",
  "Mediese skema kwotasies asseblief, 2 volwassenes en kinders van 7 en 9",
  "Car insurance for my Toyota Corolla worth R350 000, I am 41",
  "I want a personal loan of R150 000 over 36 months",
  "I want a credit card with a credit limit of R30 000",
  "Compare home loan options for R2 500 000 over 20 years",
];

function parseArgs(argv) {
  const args = { baseUrl: "http://127.0.0.1:3000", repeat: 1, dataDir: null, errors: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const value = () => {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) {
        args.errors.push(`${arg} needs a value`);
        return null;
      }
      i += 1;
      return next;
    };
    if (arg === "--base-url") {
      const v = value();
      if (v !== null) args.baseUrl = v.replace(/\/+$/, "");
    } else if (arg === "--repeat") {
      const v = value();
      const parsed = Number(v);
      if (v !== null && (!Number.isInteger(parsed) || parsed < 1 || parsed > 5)) {
        args.errors.push("--repeat must be an integer between 1 and 5");
      } else if (v !== null) args.repeat = parsed;
    } else if (arg === "--data-dir") {
      const v = value();
      if (v !== null) args.dataDir = v;
    } else if (arg.startsWith("--base-url=")) {
      args.baseUrl = arg.slice("--base-url=".length).replace(/\/+$/, "");
    } else {
      args.errors.push(`unknown argument: ${arg}`);
    }
  }
  return args;
}

function median(sorted) {
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  const rank = Math.ceil(p * sorted.length);
  return sorted[Math.min(Math.max(rank, 1), sorted.length) - 1];
}

const args = parseArgs(process.argv.slice(2));
if (args.errors.length > 0) {
  console.log(USAGE);
  for (const error of args.errors) console.log(`error: ${error}`);
  process.exit(2);
}

const wallMs = [];
let failures = 0;
let sequence = 0;
for (let round = 0; round < args.repeat; round += 1) {
  for (const text of CORPUS) {
    sequence += 1;
    const started = performance.now();
    try {
      const response = await fetch(`${args.baseUrl}/api/generate-ui`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": `203.0.113.${200 + sequence}`,
        },
        body: JSON.stringify({
          id: `timing-chat-${Date.now()}-${sequence}`,
          messages: [{ role: "user", parts: [{ type: "text", text }] }],
        }),
        signal: AbortSignal.timeout(30000),
      });
      await response.text();
      const elapsed = performance.now() - started;
      if (response.status !== 200) {
        failures += 1;
        console.log(`fail status=${response.status} text=${text.slice(0, 60)}`);
      } else {
        wallMs.push(elapsed);
      }
    } catch (error) {
      failures += 1;
      console.log(`fail error=${String(error).slice(0, 120)} text=${text.slice(0, 60)}`);
    }
  }
}

wallMs.sort((a, b) => a - b);
console.log(`timing: ${wallMs.length} answered of ${sequence} asked (repeat=${args.repeat})`);
console.log(
  `wall median: ${median(wallMs)?.toFixed(0) ?? "n/a"}ms  p95: ${percentile(wallMs, 0.95)?.toFixed(0) ?? "n/a"}ms  max: ${wallMs[wallMs.length - 1]?.toFixed(0) ?? "n/a"}ms (server + loopback, not throttled-device)`,
);

if (args.dataDir) {
  try {
    process.env.DATA_DIR = args.dataDir;
    const { store } = await import("../src/lib/db.ts");
    const { readTurnsFrom } = await import("../src/lib/runs.ts");
    const durations = readTurnsFrom(store())
      .filter((turn) => turn.path === "deterministic" && typeof turn.durationMs === "number")
      .map((turn) => turn.durationMs)
      .sort((a, b) => a - b);
    console.log(
      `journalled deterministic durations: n=${durations.length} median=${median(durations)?.toFixed(0) ?? "n/a"}ms p95=${percentile(durations, 0.95)?.toFixed(0) ?? "n/a"}ms`,
    );
  } catch (error) {
    console.log(
      `journal read failed for --data-dir=${args.dataDir}: ${String(error).slice(0, 200)}`,
    );
  }
}

process.exit(failures === 0 && wallMs.length > 0 ? 0 : 1);
