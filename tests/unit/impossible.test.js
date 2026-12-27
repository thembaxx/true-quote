// Runs the IMPOSSIBLE.md list against the live code.
// Every entry carries a probe: `resolved` entries must still pass it, `blocked`
// entries must still fail it. The day a blocked probe starts passing, this exits 1.
import { describe, expect, it } from "vitest";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));

import { limitExplanations } from "@/lib/impossible-page";
import { tools } from "@/lib/tools";

const SAMPLE_HOUSEHOLD = {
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
    const result = await tools.planMedicalYear.execute({ children: 1 }, {});
    return (
      result.options.length > 0 &&
      result.options.every((option) => typeof option.annualTotalZar === "number")
    );
  },
  "network-list": async () => {
    const result = await tools.searchMedicalPlans.execute({ children: 1 }, {});
    const keys = new Set();
    collectKeys(result, keys);
    return [...keys].some((key) => /hospital|network/i.test(key));
  },
  "live-rate-card": async () => {
    const result = await tools.searchMedicalPlans.execute({ children: 1 }, {});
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

describe("impossible list", () => {
  it("entries match prose anchors and probes match statuses", async () => {
    const markdown = await readFile(join(ROOT, "IMPOSSIBLE.md"), "utf8");
    const block = markdown.match(/<!-- impossible-list -->\s*```json\s*([\s\S]*?)```/);
    expect(block, "no impossible-list JSON block in IMPOSSIBLE.md").toBeTruthy();
    const entries = JSON.parse(block[1]);
    const anchors = new Set(anchorIds(markdown));
    const ids = new Set(entries.map((entry) => entry.id));
    for (const id of anchors) {
      expect(ids.has(id), `{#${id}} has prose but no entry in the list`).toBe(true);
    }
    for (const entry of entries) {
      expect(anchors.has(entry.id), `${entry.id} has no prose heading`).toBe(true);
      expect(limitExplanations[entry.id], entry.id).toBeTruthy();
      const probe = PROBES[entry.probe];
      expect(probe, `${entry.id} names an unknown probe`).toBeTypeOf("function");
      const present = await probe();
      expect(
        present,
        present
          ? `${entry.id} is now possible: move it to the resolved list`
          : `${entry.id} regressed: the probe no longer passes`,
      ).toBe(entry.status === "resolved");
    }
  });
});
