// Local, fixed-rate workload. Measure from scheduled time through the last byte
// so a stalled generator or server cannot hide tail latency by sending less.
import { setTimeout as delay } from "node:timers/promises";

const [port, forecast, seconds, budget] = process.argv.slice(2).map(Number);
if (
  ![port, forecast, seconds, budget].every((n) => Number.isSafeInteger(n) && n > 0) ||
  port > 65535 ||
  forecast > 100 ||
  seconds > 3600
) {
  throw new Error(
    "Usage: node scripts/soak.mjs <local port> <forecast rps (1-100)> <seconds (1-3600)> <p95 ms>",
  );
}
const rate = forecast * 3;
const paths = ["/api/health", "/", "/help"];
const results = new Map(paths.map((path) => [path, []]));
const pending = new Set();
const errors = new Map();
function fail(reason) {
  errors.set(reason, (errors.get(reason) ?? 0) + 1);
}
let dropped = 0;
async function request(path, due) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    const body = await response.text();
    if (response.status !== 200) return fail(`${path} HTTP ${response.status}`);
    if (path === "/api/health") {
      const health = JSON.parse(body);
      if (health?.ok !== true || health.database !== "ok") return fail("database unavailable");
    } else if (!body.includes("<main")) return fail(`${path} missing main`);
    results.get(path).push(performance.now() - due);
  } catch (error) {
    fail(`${path} ${error.name}`);
  }
}

const start = performance.now();
for (let i = 0; i < rate * seconds; i++) {
  const due = start + (i * 1000) / rate;
  const wait = due - performance.now();
  if (wait > 0) await delay(Math.ceil(wait));
  if (pending.size >= 100 || performance.now() - due > 1000) {
    dropped++;
    continue;
  }
  const work = request(paths[i % paths.length], due);
  pending.add(work);
  void work.finally(() => pending.delete(work));
}
await Promise.all(pending);
console.log({
  rate,
  seconds,
  elapsedMs: Math.round(performance.now() - start),
  errors: Object.fromEntries(errors),
  dropped,
});
if (errors.size || dropped) process.exitCode = 1;
for (const [path, samples] of results) {
  samples.sort((a, b) => a - b);
  const percentile = (p) => samples[Math.ceil(samples.length * p) - 1] ?? Infinity;
  console.log(path, {
    count: samples.length,
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    p99Ms: percentile(0.99),
  });
  if (percentile(0.95) > budget) process.exitCode = 1;
}
