// Eval trend gate: compare a baseline eval result file against the current
// run and fail on regressions a binary pass/fail would hide — a case that
// flipped pass→fail, or deterministic routing accuracy dropping more than
// two points. Run with two JSON paths (the nightly smoke workflow caches
// the previous run as baseline), or bare to self-test the comparator on
// synthetic pairs (part of `pnpm check` via check-all).
import { existsSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const keyOf = (c) => c.name ?? c.text;
const okOf = (c) => c.pass ?? c.detOk;

/** Regressions between two eval result objects of the same suite. */
export function compareResults(baseline, current) {
  const problems = [];
  if (!baseline || !current) return problems;
  if (baseline.suite !== current.suite) {
    return [`suite mismatch: baseline ${baseline.suite} vs current ${current.suite}`];
  }
  const before = new Map((baseline.cases ?? []).map((c) => [keyOf(c), c]));
  for (const entry of current.cases ?? []) {
    const prior = before.get(keyOf(entry));
    if (!prior) continue;
    if (okOf(prior) === true && okOf(entry) !== true) {
      problems.push(`regression: ${keyOf(entry)} flipped pass -> fail`);
    }
    if (prior.modelOk === true && entry.modelOk !== true && entry.modelOk !== null) {
      problems.push(`model regression: ${keyOf(entry)} flipped pass -> fail`);
    }
  }
  const baseAcc = baseline.deterministic?.accuracy;
  const curAcc = current.deterministic?.accuracy;
  if (typeof baseAcc === "number" && typeof curAcc === "number" && baseAcc - curAcc > 0.02) {
    problems.push(
      `deterministic routing accuracy dropped ${(baseAcc * 100).toFixed(1)}% -> ${(curAcc * 100).toFixed(1)}%`,
    );
  }
  const basePass = baseline.passed;
  const curPass = current.passed;
  if (
    typeof basePass === "number" &&
    typeof curPass === "number" &&
    baseline.total === current.total &&
    curPass < basePass
  ) {
    problems.push(`live smoke passes dropped ${basePass} -> ${curPass} of ${current.total}`);
  }
  return problems;
}

const FIXTURES = [
  [
    "routing flip detected",
    compareResults(
      {
        suite: "llm-routing",
        deterministic: { accuracy: 0.9 },
        cases: [{ text: "a", detOk: true, modelOk: true }],
      },
      {
        suite: "llm-routing",
        deterministic: { accuracy: 0.8 },
        cases: [{ text: "a", detOk: false, modelOk: false }],
      },
    ).length >= 2,
  ],
  [
    "smoke flip detected",
    compareResults(
      { suite: "live-smoke", passed: 3, total: 3, cases: [{ name: "x", pass: true }] },
      { suite: "live-smoke", passed: 2, total: 3, cases: [{ name: "x", pass: false }] },
    ).length >= 1,
  ],
  [
    "clean pair passes",
    compareResults(
      { suite: "live-smoke", passed: 3, total: 3, cases: [{ name: "x", pass: true }] },
      { suite: "live-smoke", passed: 3, total: 3, cases: [{ name: "x", pass: true }] },
    ).length === 0,
  ],
  [
    "new cases do not read as regressions",
    compareResults(
      { suite: "llm-routing", deterministic: { accuracy: 1 }, cases: [] },
      {
        suite: "llm-routing",
        deterministic: { accuracy: 1 },
        cases: [{ text: "new", detOk: true }],
      },
    ).length === 0,
  ],
];

export async function run() {
  const [baselinePath, currentPath] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (!baselinePath || !currentPath) {
    const problems = FIXTURES.filter(([, ok]) => !ok).map(([name]) => `fixture failed: ${name}`);
    console.log("eval trend");
    for (const problem of problems) console.log(`  FAIL  ${problem}`);
    console.log(`\n${FIXTURES.length - problems.length}/${FIXTURES.length} trend rules hold`);
    return { failed: problems.length, total: FIXTURES.length };
  }
  if (!existsSync(baselinePath)) {
    console.log(`eval trend: no baseline at ${baselinePath}; this run becomes the baseline`);
    return { failed: 0, total: 1 };
  }
  if (!existsSync(currentPath)) {
    console.log(`eval trend: current results missing at ${currentPath}`);
    return { failed: 1, total: 1 };
  }
  const baseline = JSON.parse(readFileSync(baselinePath, "utf8"));
  const current = JSON.parse(readFileSync(currentPath, "utf8"));
  const problems = compareResults(baseline, current);
  console.log("eval trend");
  for (const problem of problems) console.log(`  REGRESSION  ${problem}`);
  if (problems.length === 0) console.log("  no regressions against baseline");
  return { failed: problems.length, total: 1 };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
