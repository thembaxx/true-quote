// Attribute-level diffing for a comparison section. Pins the rules the cards
// rely on: equal attributes merge, regulated rows are never dropped, a missing
// value is never read as zero, and money compares on cents.
// Run with `pnpm check:compare`. No model, no network, no build.

import "./lib/alias-hooks.mjs";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";
import fc from "fast-check";

const { diffOptions, summarisePrices } = await import("../src/lib/compare.ts");
const { buildComparableOptions, compareViews } = await import("../src/lib/compare-attributes.ts");

const RUNS = 250;
const KEY_POOL = ["premium", "excess", "cover", "term", "network"];

/** A section option from a short list of { key, value } pairs. */
function option(id, attributes) {
  return {
    id,
    attributes: attributes.map(([key, value, overrides = {}]) => ({
      key,
      label: overrides.label ?? key,
      importance: overrides.importance ?? 10,
      format: overrides.format ?? "text",
      ...overrides,
      value,
    })),
  };
}

const CASES = [
  [
    "attributes every option shares merge into one section row",
    () => {
      const diff = diffOptions([
        option("a", [
          ["cover", "Comprehensive"],
          ["monthlyZar", 1249, { format: "money" }],
        ]),
        option("b", [
          ["cover", "Comprehensive"],
          ["monthlyZar", 1520, { format: "money" }],
        ]),
      ]);
      assert.deepEqual(
        diff.shared.map((row) => row.key),
        ["cover"],
      );
      assert.deepEqual(
        diff.differing.map((row) => row.key),
        ["monthlyZar"],
      );
      assert.deepEqual(diff.differing[0].values, { a: 1249, b: 1520 });
      assert.deepEqual(diff.missing, []);
    },
  ],
  [
    "a regulated attribute that is equal is kept, not dropped",
    () => {
      const diff = diffOptions([
        option("a", [
          ["excessZar", 5000, { regulated: true, format: "money" }],
          ["monthlyZar", 900, { format: "money" }],
        ]),
        option("b", [
          ["excessZar", 5000, { regulated: true, format: "money" }],
          ["monthlyZar", 1100, { format: "money" }],
        ]),
      ]);
      assert.ok(diff.shared.some((row) => row.key === "excessZar" && row.regulated));
    },
  ],
  [
    "a missing value is reported as missing, never compared as zero",
    () => {
      const diff = diffOptions([
        option("a", [["waitingPeriod", 3, { format: "count" }]]),
        option("b", [["waitingPeriod", null, { format: "count" }]]),
        option("c", []),
      ]);
      assert.deepEqual(
        diff.missing.map((row) => row.key),
        ["waitingPeriod"],
      );
      assert.deepEqual(diff.missing[0].missingIn, ["b", "c"]);
      assert.deepEqual(diff.missing[0].values, { a: 3, b: null, c: null });
      assert.deepEqual(diff.shared, []);
      assert.equal(diff.differing.length, 1);
    },
  ],
  [
    "money compares on whole cents",
    () => {
      const equal = diffOptions([
        option("a", [["premium", 1249, { format: "money" }]]),
        option("b", [["premium", "R1 249.00", { format: "money" }]]),
        option("c", [["premium", 1249.0, { format: "money" }]]),
      ]);
      assert.equal(equal.shared.length, 1, "1249 and R1 249.00 are one premium");

      const different = diffOptions([
        option("a", [["premium", 1249.0, { format: "money" }]]),
        option("b", [["premium", 1249.01, { format: "money" }]]),
      ]);
      assert.equal(different.differing.length, 1, "one cent apart is a difference");
    },
  ],
  [
    "unparseable money compares as text, not as zero",
    () => {
      const diff = diffOptions([
        option("a", [["premium", "on request", { format: "money" }]]),
        option("b", [["premium", "R0", { format: "money" }]]),
      ]);
      assert.equal(diff.differing.length, 1);
      assert.deepEqual(diff.differing[0].missingIn, []);
    },
  ],
  [
    "text ignores surrounding and repeated whitespace",
    () => {
      const diff = diffOptions([
        option("a", [["network", "  Discovery   Health "]]),
        option("b", [["network", "Discovery Health"]]),
      ]);
      assert.equal(diff.shared.length, 1);
    },
  ],
  [
    "rows are ordered by importance, then label",
    () => {
      const diff = diffOptions([
        option("a", [
          ["term", "12 months", { importance: 30, label: "Term" }],
          ["premium", 900, { importance: 1, label: "Premium", format: "money" }],
          ["excess", 5000, { importance: 20, label: "Excess", format: "money" }],
        ]),
        option("b", [
          ["term", "24 months", { importance: 30, label: "Term" }],
          ["premium", 1100, { importance: 1, label: "Premium", format: "money" }],
          ["excess", 2500, { importance: 20, label: "Excess", format: "money" }],
        ]),
      ]);
      assert.deepEqual(
        diff.differing.map((row) => row.key),
        ["premium", "excess", "term"],
      );
    },
  ],
  [
    "a single option has nothing shared",
    () => {
      const diff = diffOptions([
        option("only", [
          ["premium", 900, { format: "money" }],
          ["cover", "Hospital"],
        ]),
      ]);
      assert.deepEqual(diff.shared, []);
      assert.equal(diff.differing.length, 2);
    },
  ],
  [
    "no options is an empty diff",
    () => {
      assert.deepEqual(diffOptions([]), { differing: [], shared: [], missing: [] });
    },
  ],
  [
    "every attribute lands in exactly one list, and the lists keep their promise",
    () =>
      fc.assert(
        fc.property(
          fc.uniqueArray(fc.constantFrom(...KEY_POOL), {
            minLength: 1,
            maxLength: 5,
          }),
          fc.array(
            fc.record({
              id: fc.uuid(),
              values: fc.dictionary(
                fc.constantFrom(...KEY_POOL),
                fc.oneof(
                  fc.constant(null),
                  fc.integer({ min: 0, max: 50_000 }),
                  fc.constantFrom("A", "B", "Hospital", "Comprehensive"),
                ),
              ),
            }),
            { minLength: 1, maxLength: 4 },
          ),
          (keys, rawOptions) => {
            const options = rawOptions.map(({ id, values }) => ({
              id,
              attributes: keys
                .filter((key) => key in values)
                .map((key) => ({
                  key,
                  label: key,
                  importance: 10,
                  format: key === "premium" || key === "excess" ? "money" : "text",
                  value: values[key],
                })),
            }));
            const diff = diffOptions(options);
            const seen = [...diff.differing, ...diff.shared].map((row) => row.key);
            for (const entry of options) {
              for (const attribute of entry.attributes) {
                assert.ok(keys.includes(attribute.key), "an option invented a key");
              }
            }
            const published = [
              ...new Set(options.flatMap((entry) => entry.attributes.map((item) => item.key))),
            ];
            assert.equal(new Set(seen).size, seen.length, "a key is listed twice");
            assert.deepEqual([...seen].sort(), published.sort(), "a key went missing");

            for (const row of diff.shared) {
              assert.deepEqual(row.missingIn, [], "a shared row is missing somewhere");
            }
            for (const row of diff.missing) {
              assert.ok(diff.differing.includes(row), "a missing row must also be a differing row");
              assert.ok(row.missingIn.length > 0, "a missing row names no option");
            }
            for (const list of [diff.differing, diff.shared, diff.missing]) {
              for (let index = 1; index < list.length; index += 1) {
                const previous = list[index - 1];
                const current = list[index];
                assert.ok(
                  previous.importance < current.importance ||
                    (previous.importance === current.importance &&
                      previous.label.localeCompare(current.label) <= 0),
                  "rows are out of order",
                );
              }
            }
            assert.deepEqual(diffOptions(options), diff, "diffing is not deterministic");
          },
        ),
        { numRuns: RUNS },
      ),
  ],
  [
    "the price spread names the cheapest option",
    () => {
      const summary = summarisePrices([
        { id: "a", label: "Discovery Classic", value: 1520, cadence: "month" },
        { id: "b", label: "Bonitas Standard", value: 900, cadence: "month" },
        { id: "c", label: "Momentum Core", value: 1249, cadence: "month" },
      ]);
      assert.ok(summary);
      assert.equal(summary.count, 3);
      assert.equal(summary.min, 900);
      assert.equal(summary.max, 1520);
      assert.equal(summary.cadence, "month");
      assert.equal(summary.allEqual, false);
      assert.deepEqual(summary.cheapest, ["Bonitas Standard"]);
    },
  ],
  [
    "equal prices are stated once",
    () => {
      const summary = summarisePrices([
        { id: "a", label: "A", value: 900, cadence: "year" },
        { id: "b", label: "B", value: 900, cadence: "year" },
      ]);
      assert.ok(summary);
      assert.equal(summary.allEqual, true);
      assert.equal(summary.min, summary.max);
      assert.deepEqual(summary.cheapest, ["A", "B"]);
    },
  ],
  [
    "a tied cheapest names every tied option",
    () => {
      const summary = summarisePrices([
        { id: "a", label: "A", value: 900, cadence: "month" },
        { id: "b", label: "B", value: 900, cadence: "month" },
        { id: "c", label: "C", value: 1100, cadence: "month" },
      ]);
      assert.ok(summary);
      assert.deepEqual(summary.cheapest, ["A", "B"]);
    },
  ],
  [
    "a price summary compares on cents",
    () => {
      const summary = summarisePrices([
        { id: "a", label: "A", value: 900.001, cadence: "month" },
        { id: "b", label: "B", value: 900.004, cadence: "month" },
      ]);
      assert.ok(summary);
      assert.equal(summary.allEqual, true);
    },
  ],
  [
    "a mixed monthly and annual section has no summary",
    () => {
      assert.equal(
        summarisePrices([
          { id: "a", label: "A", value: 900, cadence: "month" },
          { id: "b", label: "B", value: 10_800, cadence: "year" },
        ]),
        null,
      );
    },
  ],
  [
    "one price is not a comparison",
    () => {
      assert.equal(summarisePrices([{ id: "a", label: "A", value: 900, cadence: "month" }]), null);
      assert.equal(summarisePrices([]), null);
    },
  ],
  [
    "an unpriced or impossible row is ignored, not turned into zero",
    () => {
      assert.equal(
        summarisePrices([
          { id: "a", label: "A", value: Number.NaN, cadence: "month" },
          { id: "b", label: "B", value: -1, cadence: "month" },
          { id: "c", label: "C", value: 900, cadence: "month" },
        ]),
        null,
      );
    },
  ],
  [
    "rate-table medical rows diff on cover shares, shared tier merges",
    () => {
      const views = buildComparableOptions("medical", [
        "medihelp-medmove",
        "bonitas-bonstart-plus",
      ]);
      assert.equal(views.length, 2);
      const diff = compareViews(views);
      const differingKeys = diff.differing.map((row) => row.key);
      assert.ok(differingKeys.includes("gpCoverPct"), "GP cover differs and must be listed");
      const sharedKeys = diff.shared.map((row) => row.key);
      assert.ok(sharedKeys.includes("tier"), "both are hospital-only and must merge");
      for (const view of views) {
        const gp = view.option.attributes.find((attr) => attr.key === "gpCoverPct");
        assert.equal(typeof gp.value, "number");
      }
    },
  ],
  [
    "unknown and duplicate ids never enter the comparison",
    () => {
      const views = buildComparableOptions("medical", [
        "medihelp-medmove",
        "medihelp-medmove",
        "no-such-plan",
      ]);
      assert.equal(views.length, 1);
      assert.equal(views[0].id, "medihelp-medmove");
      assert.deepEqual(buildComparableOptions("credit", ["nope"]), []);
    },
  ],
  [
    "insurance excess is a regulated differing attribute",
    () => {
      const views = buildComparableOptions("insurance", ["outsurance-car", "santam-car"]);
      assert.equal(views.length, 2);
      const diff = compareViews(views);
      const excess = diff.differing.find((row) => row.key === "excessZar");
      assert.ok(excess, "excess must be listed when it differs");
      assert.equal(excess.regulated, true);
      assert.equal(excess.values["outsurance-car"], 2500);
      assert.equal(excess.values["santam-car"], 2000);
    },
  ],
  [
    "credit fees in the table are capped the way the engine caps them",
    () => {
      const views = buildComparableOptions("credit", ["capitec-personal-loan"]);
      const attrs = views[0].option.attributes;
      const initiation = attrs.find((attr) => attr.key === "initiationFeeZar");
      const service = attrs.find((attr) => attr.key === "serviceFeeZar");
      assert.equal(initiation.value, 1207.5);
      assert.equal(service.value, 69);
    },
  ],
  [
    "phone, home loan and credit card rows enter the same table",
    () => {
      const phone = buildComparableOptions("insurance", ["naked-phone", "santam-phone"]);
      assert.equal(phone.length, 2);
      const phoneDiff = compareViews(phone);
      assert.ok(phoneDiff.differing.some((row) => row.key === "excessZar"));

      const home = buildComparableOptions("credit", ["fnb-home-loan", "nedbank-home-loan"]);
      assert.equal(home.length, 2);
      const homeAttrs = home[0].option.attributes.map((attr) => attr.key);
      assert.ok(homeAttrs.includes("maxTermMonths"));

      const card = buildComparableOptions("credit", ["fnb-credit-card", "capitec-credit-card"]);
      assert.equal(card.length, 2);
      const cardDiff = compareViews(card);
      assert.ok(cardDiff.differing.some((row) => row.key === "annualRatePct"));
    },
  ],
  [
    "a summary always brackets its rows and names only the cheapest",
    () =>
      fc.assert(
        fc.property(
          fc.array(
            fc.record({
              id: fc.uuid(),
              label: fc.constantFrom("A", "B", "C"),
              value: fc.integer({ min: 0, max: 100_000 }),
              cadence: fc.constantFrom("month", "year"),
            }),
            { maxLength: 6 },
          ),
          (facts) => {
            const summary = summarisePrices(facts);
            const sameCadence = new Set(facts.map((fact) => fact.cadence)).size <= 1;
            if (facts.length < 2 || !sameCadence) {
              assert.equal(summary, null);
              return;
            }
            assert.ok(summary);
            assert.equal(summary.count, facts.length);
            assert.ok(summary.min <= summary.max);
            assert.equal(summary.allEqual, summary.min === summary.max);
            for (const label of summary.cheapest) {
              assert.ok(
                facts.some((fact) => fact.label === label && fact.value === summary.min),
                "a cheapest label does not belong to a cheapest row",
              );
            }
          },
        ),
        { numRuns: RUNS },
      ),
  ],
];

export async function run() {
  let failed = 0;
  const width = Math.max(...CASES.map(([name]) => name.length));

  console.log("compare check");

  for (const [index, [name, check]] of CASES.entries()) {
    try {
      await check();
      console.log(`  pass  ${String(index + 1).padStart(2)}. ${name.padEnd(width)}`);
    } catch (error) {
      failed += 1;
      console.log(`  FAIL  ${String(index + 1).padStart(2)}. ${name.padEnd(width)}`);
      for (const line of String(error.message).split("\n").slice(0, 8))
        console.log(`        ${line}`);
    }
  }

  console.log(`\n${CASES.length - failed}/${CASES.length} compare cases held`);
  return { failed, total: CASES.length };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
