// The experiment register, enforced: every decision we are testing carries a
// success bar, a binding constraint class and a kill date, and an open
// experiment whose kill date has passed fails the build until a verdict is
// recorded. That is the "if there is no verdict by the kill date, it is killed"
// rule made executable instead of a promise. Run with `pnpm check:experiments`
// (part of `pnpm check`). No model, no network.
//
// The register lives in `experiments/register.json`. The predicates are
// exported and covered by fixtures below, so a rule that stops matching fails
// here instead of passing everything.

import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const REGISTER = "experiments/register.json";
const CONSTRAINTS = new Set(["real", "inherited", "verification"]);
const STATUSES = new Set(["open", "pass", "kill"]);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function isIsoDate(value) {
  return typeof value === "string" && ISO_DATE.test(value) && !Number.isNaN(Date.parse(value));
}

/** Structural rules for one experiment, independent of today's date. */
export function experimentProblems(entry, index) {
  const problems = [];
  const where = `experiment ${index + 1}${entry && entry.id ? ` (${entry.id})` : ""}`;
  if (!entry || typeof entry !== "object") return [`${where} is not an object`];
  if (!entry.id || typeof entry.id !== "string" || !/^[a-z0-9-]+$/.test(entry.id)) {
    problems.push(`${where} needs a lowercase slug id`);
  }
  for (const field of ["decision", "test", "success"]) {
    if (typeof entry[field] !== "string" || entry[field].trim().length < 10) {
      problems.push(`${where} needs a ${field} of at least 10 characters`);
    }
  }
  if (!CONSTRAINTS.has(entry.constraint)) {
    problems.push(`${where} needs constraint one of real, inherited, verification`);
  }
  if (!STATUSES.has(entry.status)) {
    problems.push(`${where} needs status open, pass or kill`);
  }
  if (!isIsoDate(entry.killDate)) {
    problems.push(`${where} needs an ISO killDate (yyyy-mm-dd)`);
  }
  if (entry.status === "pass" || entry.status === "kill") {
    if (typeof entry.verdict !== "string" || entry.verdict.trim().length < 10) {
      problems.push(`${where} is ${entry.status} without a recorded verdict`);
    }
    if (!isIsoDate(entry.verdictDate)) {
      problems.push(`${where} is ${entry.status} without an ISO verdictDate`);
    }
  }
  if (entry.status === "open" && entry.verdict !== null && entry.verdict !== undefined) {
    problems.push(`${where} is still open but carries a verdict; set status pass or kill`);
  }
  return problems;
}

/** Today's date as yyyy-mm-dd (UTC), the comparison the kill date is held to. */
export function todayIso(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

/** Open experiments whose kill date has passed with no verdict. */
export function overdueProblems(entries, today) {
  const problems = [];
  for (const entry of entries) {
    if (!entry || entry.status !== "open" || !isIsoDate(entry.killDate)) continue;
    if (today > entry.killDate) {
      problems.push(
        `experiment ${entry.id} passed its kill date ${entry.killDate} without a verdict: record status pass or kill with a verdict and date`,
      );
    }
  }
  return problems;
}

const FIXTURES = [
  [
    "valid open experiment has no structural problems",
    experimentProblems(
      {
        id: "sample-test",
        decision: "Test a decision instead of debating it.",
        test: "Run the cheapest test with fresh participants.",
        success: "At least 4 of 5 state the trade-off correctly.",
        constraint: "verification",
        killDate: "2027-01-15",
        status: "open",
        verdict: null,
        verdictDate: null,
      },
      0,
    ).length === 0,
  ],
  [
    "missing success bar is caught",
    experimentProblems(
      {
        id: "sample-test",
        decision: "Test a decision instead of debating it.",
        test: "Run the cheapest test with fresh participants.",
        success: "",
        constraint: "verification",
        killDate: "2027-01-15",
        status: "open",
      },
      0,
    ).some((problem) => problem.includes("success")),
  ],
  [
    "unknown constraint class is caught",
    experimentProblems(
      {
        id: "sample-test",
        decision: "Test a decision instead of debating it.",
        test: "Run the cheapest test with fresh participants.",
        success: "At least 4 of 5 state the trade-off correctly.",
        constraint: "vibes",
        killDate: "2027-01-15",
        status: "open",
      },
      0,
    ).some((problem) => problem.includes("constraint")),
  ],
  [
    "kill without verdict is caught",
    experimentProblems(
      {
        id: "sample-test",
        decision: "Test a decision instead of debating it.",
        test: "Run the cheapest test with fresh participants.",
        success: "At least 4 of 5 state the trade-off correctly.",
        constraint: "verification",
        killDate: "2027-01-15",
        status: "kill",
        verdict: null,
        verdictDate: null,
      },
      0,
    ).some((problem) => problem.includes("verdict")),
  ],
  [
    "open experiment past its kill date is overdue",
    overdueProblems([{ id: "sample-test", status: "open", killDate: "2027-01-15" }], "2027-01-16")
      .length === 1,
  ],
  [
    "open experiment on its kill date is still allowed",
    overdueProblems([{ id: "sample-test", status: "open", killDate: "2027-01-15" }], "2027-01-15")
      .length === 0,
  ],
  [
    "closed experiment past its kill date is fine",
    overdueProblems([{ id: "sample-test", status: "kill", killDate: "2027-01-15" }], "2027-02-01")
      .length === 0,
  ],
];

export async function run() {
  const problems = [];
  let total = 0;

  for (const [name, holds] of FIXTURES) {
    total += 1;
    if (!holds) problems.push(`fixture failed: ${name}`);
  }

  const raw = readFileSync(new URL(`../${REGISTER}`, import.meta.url), "utf8");
  const register = JSON.parse(raw);
  const entries = Array.isArray(register.experiments) ? register.experiments : [];
  total += 1;
  if (entries.length === 0) problems.push(`${REGISTER} has no experiments`);

  const seen = new Set();
  entries.forEach((entry, index) => {
    total += 1;
    problems.push(...experimentProblems(entry, index));
    if (entry && typeof entry.id === "string") {
      if (seen.has(entry.id)) problems.push(`duplicate experiment id: ${entry.id}`);
      seen.add(entry.id);
    }
  });

  const overdue = overdueProblems(entries, todayIso());
  total += 1;
  problems.push(...overdue);

  console.log("experiment register check");
  for (const problem of problems) console.log(`  FAIL  ${problem}`);
  console.log(`\n${total - problems.length}/${total} experiment rules hold`);
  return { failed: problems.length, total };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
