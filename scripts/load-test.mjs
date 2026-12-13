// Option B load harness (plan 037): measures the shipped single-instance
// shape against operator-registered bars. This script refuses to verdict
// without them: no numeric traffic forecast or p95 bar exists in the repo,
// and inventing one here would be fabricated evidence.
//
// What this measures: GET /api/health latency only. That route answers 200
// only when the store is persistent, the Docker volume is mounted (in the
// shipped image shape) and the node:sqlite database passes its integrity
// and writability probe (src/app/api/health/route.ts). This script
// therefore measures store/health latency only, NOT model latency: no
// comparison, model call or card rendering is exercised.
//
// Two-instance warning: two URLs sharing one DATA_DIR tests WAL locking on
// one host, not multi-instance serving. Both processes open the same
// SQLite file on the same filesystem, so a pass here does not prove two
// hosts can share the store. Cross-process lock behaviour still needs the
// seeded recorded turn described by --check-config.
//
// Model, stated honestly: closed-loop. --concurrency workers each issue
// the next request only after the previous one finishes, so the exercised
// rate depends on concurrency and latency together. It is not an open-loop
// offered rate, and requests are spread across the given base URLs by
// worker index.
//
// Usage:
//   node scripts/load-test.mjs --p95-ms 500 --forecast-rps 20
//   node scripts/load-test.mjs --base-url http://127.0.0.1:3000 \
//     --base-url http://127.0.0.1:3001 --concurrency 20 --requests 500 \
//     --p95-ms 500 --forecast-rps 20
//   node scripts/load-test.mjs --check-config \
//     --base-url http://127.0.0.1:3000 --base-url http://127.0.0.1:3001
//
// Exit codes: 0 pass (or valid --check-config), 1 fail versus the p95 bar
// or any request error, 2 usage / no verdict.

const USAGE = [
  "usage: node scripts/load-test.mjs [--base-url <url> ...] [--concurrency N] [--requests N] [--timeout-ms N] --p95-ms <required> --forecast-rps <required>",
  "       node scripts/load-test.mjs --check-config --base-url <url> --base-url <url>",
  "required bars must be pre-registered by the operator; this script invents none.",
].join("\n");

const DEFAULT_BASE_URL = "http://127.0.0.1:3000";
const DEFAULT_CONCURRENCY = 10;
const DEFAULT_REQUESTS = 100;
const DEFAULT_TIMEOUT_MS = 10000;

function parseArgs(argv) {
  const args = {
    baseUrls: [],
    concurrency: DEFAULT_CONCURRENCY,
    requests: DEFAULT_REQUESTS,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    p95Ms: null,
    forecastRps: null,
    checkConfig: false,
    errors: [],
  };
  const needValue = (flag, index) => {
    const value = argv[index + 1];
    if (value === undefined || value.startsWith("--")) {
      args.errors.push(`${flag} needs a value`);
      return null;
    }
    return value;
  };
  const toPositiveNumber = (flag, value) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      args.errors.push(`${flag} must be a positive number (got ${value})`);
      return null;
    }
    return parsed;
  };
  const toPositiveInt = (flag, value) => {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1) {
      args.errors.push(`${flag} must be a positive integer (got ${value})`);
      return null;
    }
    return parsed;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--check-config") {
      args.checkConfig = true;
    } else if (arg === "--base-url") {
      const value = needValue(arg, i);
      if (value !== null) {
        i += 1;
        args.baseUrls.push(value.replace(/\/+$/, ""));
      }
    } else if (arg.startsWith("--base-url=")) {
      args.baseUrls.push(arg.slice("--base-url=".length).replace(/\/+$/, ""));
    } else if (arg === "--concurrency") {
      const value = needValue(arg, i);
      if (value !== null) {
        i += 1;
        args.concurrency = toPositiveInt(arg, value) ?? args.concurrency;
      }
    } else if (arg === "--requests") {
      const value = needValue(arg, i);
      if (value !== null) {
        i += 1;
        args.requests = toPositiveInt(arg, value) ?? args.requests;
      }
    } else if (arg === "--timeout-ms") {
      const value = needValue(arg, i);
      if (value !== null) {
        i += 1;
        args.timeoutMs = toPositiveInt(arg, value) ?? args.timeoutMs;
      }
    } else if (arg === "--p95-ms") {
      const value = needValue(arg, i);
      if (value !== null) {
        i += 1;
        args.p95Ms = toPositiveNumber(arg, value);
      }
    } else if (arg === "--forecast-rps") {
      const value = needValue(arg, i);
      if (value !== null) {
        i += 1;
        args.forecastRps = toPositiveNumber(arg, value);
      }
    } else if (arg.startsWith("--p95-ms=")) {
      args.p95Ms = toPositiveNumber("--p95-ms", arg.slice("--p95-ms=".length));
    } else if (arg.startsWith("--forecast-rps=")) {
      args.forecastRps = toPositiveNumber("--forecast-rps", arg.slice("--forecast-rps=".length));
    } else {
      args.errors.push(`unknown argument: ${arg}`);
    }
  }
  if (args.baseUrls.length === 0) args.baseUrls = [DEFAULT_BASE_URL];
  for (const url of args.baseUrls) {
    try {
      new URL(url);
    } catch {
      args.errors.push(`invalid --base-url: ${url}`);
    }
  }
  return args;
}

function percentile(sortedMs, p) {
  if (sortedMs.length === 0) return null;
  const rank = Math.ceil(p * sortedMs.length);
  return sortedMs[Math.min(Math.max(rank, 1), sortedMs.length) - 1];
}

function printCheckConfig(args) {
  const distinct = new Set(args.baseUrls);
  console.log("check-config: validating base URLs only; no requests fired, no verdict.");
  console.log(`base-urls: ${args.baseUrls.length} given, ${distinct.size} distinct`);
  for (const url of args.baseUrls) console.log(`  ${url}`);
  if (args.baseUrls.length < 2 || distinct.size !== args.baseUrls.length) {
    console.log("FAIL: two-instance mode needs at least two distinct --base-url values.");
    console.log(USAGE);
    return 2;
  }
  console.log("PASS: base URLs are distinct. This does not prove lock behaviour.");
  console.log("");
  console.log("Cross-process lock assertion still needs a seeded recorded turn.");
  console.log("This script does not fake a lock pass. Exact manual steps:");
  console.log("  1. Start two instances on one host against the SAME DATA_DIR (this tests");
  console.log("     WAL locking on one host, not multi-instance serving):");
  console.log(
    `       instance A: DATA_DIR=<shared-dir> pnpm start -- -p 3000   (${args.baseUrls[0]})`,
  );
  console.log(
    `       instance B: DATA_DIR=<shared-dir> pnpm start -- -p 3001   (${args.baseUrls[1]})`,
  );
  console.log("  2. Seed one recorded turn: ask a priced comparison question through the app");
  console.log("     on instance A so a finished turn is journaled in the shared store.");
  console.log("     The decision API refuses unknown or failed turns, so the seed turn must");
  console.log("     be a recorded, ok turn with figures.");
  console.log("  3. Propose a decision on instance A (src/app/api/decision/route.ts):");
  console.log(`       POST ${args.baseUrls[0]}/api/decision`);
  console.log('       {"action":"propose","chatId":"<chat id>","turnId":"<seeded turn id>",');
  console.log('        "quote":{"productId":"<id>","category":"medical",');
  console.log('                 "provider":"<provider>","name":"<plan name>","monthlyZar":<n>}}');
  console.log("     Quote fields are quoteSchema in src/lib/decisions.ts; category is one of");
  console.log("     medical, insurance, credit. Copy the quote from the seeded card.");
  console.log("     Record the returned decisionId.");
  console.log("  4. Confirm the same decisionId on instance B (the other process):");
  console.log(`       POST ${args.baseUrls[1]}/api/decision`);
  console.log('       {"action":"confirm","decisionId":"<decisionId>","consent":true}');
  console.log("     Expect exactly one bound reference. A second confirm of the same");
  console.log("     decision, or a racing propose for the same quote, must not mint a");
  console.log("     second reference.");
  console.log("  5. Record both responses with timestamps and check the decisions table in");
  console.log("     the shared truequote.db holds exactly one bound row for that decision.");
  console.log("     Only that recorded evidence is a lock pass; this script gives none.");
  return 0;
}

async function runLoad(args) {
  const total = args.requests;
  const workers = Math.min(args.concurrency, total);
  const latencies = [];
  let completed = 0;
  let errors = 0;
  let nextIndex = 0;

  async function worker(workerIndex) {
    const baseUrl = args.baseUrls[workerIndex % args.baseUrls.length];
    const url = `${baseUrl}/api/health`;
    while (true) {
      const mine = nextIndex;
      nextIndex += 1;
      if (mine >= total) return;
      const started = performance.now();
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(args.timeoutMs),
          cache: "no-store",
        });
        const elapsed = performance.now() - started;
        // Drain the body so the connection is released honestly.
        await response.text();
        if (response.status !== 200) {
          errors += 1;
        } else {
          latencies.push(elapsed);
        }
      } catch {
        errors += 1;
      }
      completed += 1;
    }
  }

  const wallStarted = performance.now();
  await Promise.all(Array.from({ length: workers }, (_, i) => worker(i)));
  const wallSeconds = (performance.now() - wallStarted) / 1000;

  latencies.sort((a, b) => a - b);
  const p50 = percentile(latencies, 0.5);
  const p95 = percentile(latencies, 0.95);
  const max = latencies.length > 0 ? latencies[latencies.length - 1] : null;
  const exercisedRps = wallSeconds > 0 ? completed / wallSeconds : null;
  const p95Pass = p95 !== null && p95 <= args.p95Ms;
  const pass = p95Pass && errors === 0;

  console.log("load-test: GET /api/health only (store/health latency, not model latency)");
  console.log(
    `model: closed-loop, ${workers} workers, requests round-robin across ${args.baseUrls.length} base-url(s)`,
  );
  for (const url of args.baseUrls) console.log(`  target: ${url}/api/health`);
  console.log(`count: ${completed} completed of ${total} requested`);
  console.log(`errors: ${errors} (non-200, timeout or fetch failure)`);
  console.log(
    `p50: ${p50 === null ? "n/a" : `${p50.toFixed(1)}ms`}  p95: ${p95 === null ? "n/a" : `${p95.toFixed(1)}ms`}  max: ${max === null ? "n/a" : `${max.toFixed(1)}ms`}  (nearest-rank on ok responses, n=${latencies.length})`,
  );
  console.log(
    `bar: p95 <= ${args.p95Ms}ms -> ${p95 === null ? "FAIL (no ok responses)" : p95Pass ? "PASS" : "FAIL"}`,
  );
  console.log(
    `forecast: operator-supplied ${args.forecastRps} rps; exercised ${exercisedRps === null ? "n/a" : `${exercisedRps.toFixed(2)} rps`} over ${wallSeconds.toFixed(2)}s wall (closed-loop achieved rate, not an open-loop offered rate)`,
  );
  if (exercisedRps !== null && exercisedRps < args.forecastRps) {
    console.log(
      "note: exercised rate is below the stated forecast, so this run did not reach forecast throughput. The verdict below is still the p95 bar plus zero errors, as defined here.",
    );
  }
  console.log(`verdict: ${pass ? "PASS" : "FAIL"} (p95 bar plus zero errors)`);
  return pass ? 0 : 1;
}

const args = parseArgs(process.argv.slice(2));

if (args.errors.length > 0) {
  console.log(USAGE);
  for (const error of args.errors) console.log(`error: ${error}`);
  process.exit(2);
}

if (args.checkConfig) {
  process.exit(printCheckConfig(args));
}

if (args.p95Ms === null || args.forecastRps === null) {
  console.log(USAGE);
  console.log("no verdict: forecast/p95 bar must be pre-registered by operator");
  process.exit(2);
}

process.exit(await runLoad(args));
