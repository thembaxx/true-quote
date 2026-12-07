// Runs the IMPOSSIBLE.md list against the live code.
// Every entry carries a probe: `resolved` entries must still pass it, `blocked`
// entries must still fail it. The day a blocked probe starts passing, this exits 1.

import "./lib/alias-hooks.mjs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const { tools } = await import("../src/lib/tools.ts");

const SAMPLE_HOUSEHOLD = {
  mainMemberAge: 40,
  children: 1,
  monthlyBudgetZar: 6000,
  insurance: { product: "car", sumInsuredZar: 180000, ageYears: 40 },
  loan: { principalZar: 50000, termMonths: 24 },
};

function collectKeys(node, keys, depth = 0) {
  if (depth > 8 || node === null || node === undefined) return;
  if (Array.isArray(node)) {
    for (const item of node) collectKeys(item, keys, depth + 1);
    return;
  }
  if (typeof node !== "object") return;
  for (const [key, value] of Object.entries(node)) {
    keys.add(key);
    collectKeys(value, keys, depth + 1);
  }
}

/** Each probe answers one question: can the app do this yet? */
const PROBES = {
  "household-year": async () => {
    const result = await tools.planHousehold.execute(SAMPLE_HOUSEHOLD, {});
    return typeof result.annualTotalZar === "number" && result.parts.length > 0;
  },
  "plan-year": async () => {
    const result = await tools.planMedicalYear.execute({ mainMemberAge: 40, children: 1 }, {});
    return (
      result.options.length > 0 &&
      result.options.every((option) => typeof option.annualTotalZar === "number")
    );
  },
  "network-list": async () => {
    const result = await tools.searchMedicalPlans.execute({ mainMemberAge: 40, children: 1 }, {});
    const keys = new Set();
    collectKeys(result, keys);
    return [...keys].some((key) => /hospital|network/i.test(key));
  },
  "live-rate-card": async () => {
    const result = await tools.searchMedicalPlans.execute({ mainMemberAge: 40, children: 1 }, {});
    const keys = new Set();
    collectKeys(result, keys);
    return [...keys].some((key) => /ratecard|effective|version|validfrom|validuntil/i.test(key));
  },
  "cross-category-rank": async () => {
    const keys = new Set();
    collectKeys(
      await tools.searchInsuranceQuotes.execute(
        { product: "car", sumInsuredZar: 180000, ageYears: 40 },
        {},
      ),
      keys,
    );
    collectKeys(
      await tools.calculateCreditOptions.execute({ principalZar: 50000, termMonths: 24 }),
      keys,
    );
    return [...keys].some((key) => /per(unit|rand|thousand)|coverper|valueper/i.test(key));
  },
};

function anchorIds(markdown) {
  return [...markdown.matchAll(/^## .*\{#([a-z0-9-]+)\}/gm)].map((match) => match[1]);
}

export async function run() {
  const problems = [];
  const markdown = await readFile(join(ROOT, "IMPOSSIBLE.md"), "utf8");
  const block = markdown.match(/<!-- impossible-list -->\s*```json\s*([\s\S]*?)```/);

  if (!block) {
    console.log("impossible check");
    console.log("  FAIL  no <!-- impossible-list --> JSON block in IMPOSSIBLE.md");
    return { failed: 1, total: 0 };
  }

  const entries = JSON.parse(block[1]);
  const anchors = new Set(anchorIds(markdown));
  const ids = new Set(entries.map((entry) => entry.id));

  for (const id of anchors) {
    if (!ids.has(id)) problems.push(`{#${id}} has prose but no entry in the list`);
  }

  console.log("impossible check");

  const width = Math.max(...entries.map((entry) => entry.id.length));
  let rows = 0;

  for (const entry of entries) {
    rows += 1;

    if (!anchors.has(entry.id)) {
      problems.push(`${entry.id} has no prose heading with {#${entry.id}}`);
      continue;
    }

    const probe = PROBES[entry.probe];
    if (!probe) {
      problems.push(`${entry.id} names an unknown probe, "${entry.probe}"`);
      continue;
    }

    const present = await probe();
    const expected = entry.status === "resolved";
    const ok = present === expected;
    const state = present ? "present" : "absent";

    console.log(
      `  ${ok ? "pass" : "FAIL"}  ${entry.status.padEnd(8)}  ${entry.id.padEnd(width)}  ${state.padEnd(7)}  ${entry.title}`,
    );

    if (!ok) {
      problems.push(
        present
          ? `${entry.id} is now possible: move it to the resolved list`
          : `${entry.id} regressed: the probe no longer passes`,
      );
    }
  }

  for (const problem of problems) console.log(`        ${problem}`);
  console.log(`\n${rows - problems.length}/${rows} entries match the code`);

  return { failed: problems.length, total: rows };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
