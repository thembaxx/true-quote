// Grounding mutation fuzz: every prop of every element in a builder spec is
// mutated (numbers ±0.01/+1, strings appended, booleans flipped) plus a few
// structural mutations, and the verifier must reject all of them except the
// documented untraced set: section/root titles and column counts (layout and
// headings are model-owned by design, and title figures are still traced
// separately) and card reordering (reported as an unsorted_grid warning,
// not an error — the figures and ranks themselves still trace).
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import { buildSpecFromToolParts } from "@/lib/deterministic-spec";
import { tools } from "@/lib/tools";
import { verifySpec } from "@/lib/verify/grounding";

const UNTRACED_PROPS = new Set(["title", "columns"]);

async function fuzz(label, parts) {
  const spec = buildSpecFromToolParts(parts);
  assert.ok(spec, `${label}: builder priced nothing`);
  const base = verifySpec(spec, parts);
  assert.equal(
    base.ok,
    true,
    `${label}: unmutated built spec must verify (${JSON.stringify(base.errors)})`,
  );

  const survivors = [];
  let total = 0;
  const trial = (mutLabel, mutate) => {
    total += 1;
    const copy = structuredClone(spec);
    mutate(copy);
    if (verifySpec(copy, parts).ok) survivors.push(mutLabel);
  };

  for (const [id, element] of Object.entries(spec.elements)) {
    const props = element.props ?? {};
    for (const [key, value] of Object.entries(props)) {
      if (typeof value === "number") {
        trial(`${id}.${key} +0.01`, (s) => {
          s.elements[id].props[key] += 0.01;
        });
        trial(`${id}.${key} +1`, (s) => {
          s.elements[id].props[key] += 1;
        });
      } else if (typeof value === "string") {
        trial(`${id}.${key} appendX`, (s) => {
          s.elements[id].props[key] += "X";
        });
      } else if (typeof value === "boolean") {
        trial(`${id}.${key} flip`, (s) => {
          s.elements[id].props[key] = !value;
        });
      }
    }
  }
  trial("root->nonexistent", (s) => {
    s.root = "nope";
  });
  trial("delete a card element", (s) => {
    const first = Object.keys(s.elements).find((k) => /Card$/.test(s.elements[k].type ?? ""));
    if (first) delete s.elements[first];
  });
  trial("invented card element", (s) => {
    const card = Object.values(s.elements).find((e) => /Card$/.test(e.type ?? ""));
    s.elements["card-invented"] = structuredClone(card);
    s.elements["card-invented"].props.productId = "invented-plan";
  });

  const unexpected = survivors.filter((name) => {
    const prop = name.slice(name.indexOf(".") + 1).split(" ")[0];
    return !UNTRACED_PROPS.has(prop);
  });
  assert.deepEqual(
    unexpected,
    [],
    `${label}: ${unexpected.length}/${total} mutations survived verification:\n${unexpected.join("\n")}`,
  );
  return { total, survivors };
}

describe("grounding mutation fuzz", () => {
  it("medical spec: every traced mutation is rejected", async () => {
    const output = await tools.searchMedicalPlans.execute({ children: 1 }, {});
    const { total, survivors } = await fuzz("medical", [
      { type: "tool-searchMedicalPlans", output },
    ]);
    console.log(
      `medical fuzz: ${total} mutations, survivors=${survivors.length} (titles/columns only)`,
    );
    assert.ok(total >= 100, `medical fuzz too thin: ${total}`);
  });

  it("insurance spec: every traced mutation is rejected", async () => {
    const output = await tools.searchInsuranceQuotes.execute(
      { product: "car", sumInsuredZar: 300_000, ageYears: 40 },
      {},
    );
    const { total, survivors } = await fuzz("insurance", [
      { type: "tool-searchInsuranceQuotes", output },
    ]);
    console.log(
      `insurance fuzz: ${total} mutations, survivors=${survivors.length} (titles/columns only)`,
    );
    assert.ok(total >= 50, `insurance fuzz too thin: ${total}`);
  });

  it("reversing card order warns unsorted_grid but does not invent an error", async () => {
    const output = await tools.searchMedicalPlans.execute({ children: 1 }, {});
    const parts = [{ type: "tool-searchMedicalPlans", output }];
    const spec = buildSpecFromToolParts(parts);
    assert.ok(spec);
    const reversed = structuredClone(spec);
    for (const element of Object.values(reversed.elements)) {
      if (Array.isArray(element.children) && element.children.length > 1) {
        element.children.reverse();
      }
    }
    const report = verifySpec(reversed, parts);
    assert.equal(report.ok, true);
    assert.ok(
      report.warnings.some((w) => w.code === "unsorted_grid"),
      `expected unsorted_grid warning, got ${JSON.stringify(report.warnings)}`,
    );
  });
});
