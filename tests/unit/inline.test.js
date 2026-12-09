// Invariants for the inline answer projected from verified cards.
// Run with `pnpm check:inline`. No model, no network, no build.
import { describe, it } from "vitest";

import assert from "node:assert/strict";


import { readInlineSummary } from "@/lib/inline-result";

const offer = (overrides = {}) => ({
  type: "ProductComparisonCard",
  props: {
    productId: "med-1",
    category: "medical",
    provider: "Medihelp",
    name: "MedMove",
    monthlyZar: 2730,
    finePrintCatch: "No day-to-day benefit. Hospital-only cover.",
    rank: 1,
    ...overrides,
  },
});

const annual = (overrides = {}) => ({
  type: "AnnualCostCard",
  props: {
    productId: "med-1",
    category: "medical",
    provider: "Medihelp",
    name: "MedMove",
    monthlyPremiumZar: 2730,
    annualPremiumZar: 32760,
    annualShortfallZar: 10700,
    annualTotalZar: 43460,
    finePrintCatch: "No day-to-day benefit. Hospital-only cover.",
    rank: 1,
    ...overrides,
  },
});

const metric = (overrides = {}) => ({
  type: "MetricCard",
  props: {
    label: "Expected co-payment",
    value: "R1 245",
    hint: "Uses benchmark costs.",
    ...overrides,
  },
});

const scenario = (overrides = {}) => ({
  type: "ScenarioSimulatorCard",
  props: {
    plan: "Bonitas BonStart Plus",
    scenario: "GP visit",
    typicalCostZar: 750,
    medicalAidPaysZar: 300,
    outOfPocketZar: 450,
    caveat: "Benchmark costs, not a quote.",
    ...overrides,
  },
});

const spec = (...elements) => {
  const entries = elements.map((element, index) => [`e${index}`, element]);
  return {
    root: "root",
    elements: {
      root: { type: "SectionGrid", props: {}, children: entries.map(([key]) => key) },
      ...Object.fromEntries(entries),
    },
  };
};

const CASES = [
  [
    "no spec or no priced cards produces no inline answer",
    () => {
      assert.equal(readInlineSummary(null), null);
      assert.equal(readInlineSummary(spec()), null);
      assert.equal(readInlineSummary(spec({ type: "SectionGrid", props: {} })), null);
    },
  ],
  [
    "a single offer copies the price, provider and catch exactly",
    () => {
      const summary = readInlineSummary(spec(offer()));
      assert.equal(summary?.count, 1);
      assert.equal(summary?.best?.productId, "med-1");
      assert.equal(summary?.best?.monthlyZar, 2730);
      assert.equal(summary?.best?.finePrintCatch, "No day-to-day benefit. Hospital-only cover.");
    },
  ],
  [
    "rank one wins even when it is not first in the spec",
    () => {
      const summary = readInlineSummary(
        spec(
          offer({ productId: "med-2", name: "BonStart", monthlyZar: 1990, rank: 2 }),
          offer({ productId: "med-1", name: "MedMove", monthlyZar: 2730, rank: 1 }),
        ),
      );
      assert.equal(summary?.best?.productId, "med-1");
      assert.equal(summary?.basis, "rank");
      assert.equal(summary?.count, 2);
    },
  ],
  [
    "without a rank the cheapest comparable monthly price wins",
    () => {
      const summary = readInlineSummary(
        spec(
          offer({ productId: "med-2", name: "BonStart", monthlyZar: 1990, rank: undefined }),
          offer({ productId: "med-1", name: "MedMove", monthlyZar: 2730, rank: undefined }),
        ),
      );
      assert.equal(summary?.best?.productId, "med-2");
      assert.equal(summary?.basis, "price");
    },
  ],
  [
    "an annual card carries the annual figures and wins a duplicate id",
    () => {
      const summary = readInlineSummary(spec(offer(), annual()));
      assert.equal(summary?.count, 1);
      assert.equal(summary?.best?.annualTotalZar, 43460);
      assert.equal(summary?.best?.annualShortfallZar, 10700);
      assert.equal(summary?.best?.monthlyZar, 2730);
    },
  ],
  [
    "annual cards compare on the annual total when every row has one",
    () => {
      const summary = readInlineSummary(
        spec(
          annual({ productId: "med-2", name: "BonStart", annualTotalZar: 38000, rank: undefined }),
          annual({ productId: "med-1", name: "MedMove", annualTotalZar: 43460, rank: undefined }),
        ),
      );
      assert.equal(summary?.best?.productId, "med-2");
    },
  ],
  [
    "metrics and scenarios survive a product answer as secondary evidence",
    () => {
      const summary = readInlineSummary(spec(offer(), metric(), scenario()));
      assert.equal(summary?.best?.productId, "med-1");
      assert.equal(summary?.metrics[0]?.label, "Expected co-payment");
      assert.equal(summary?.scenario?.outOfPocketZar, 450);
    },
  ],
  [
    "a metric-only answer has no lockable product",
    () => {
      const summary = readInlineSummary(
        spec(metric(), metric({ label: "Expected annual gap", value: "R10 700" })),
      );
      assert.equal(summary?.best, null);
      assert.equal(summary?.count, 0);
      assert.equal(summary?.metrics.length, 2);
      assert.equal(summary?.metrics[1]?.value, "R10 700");
    },
  ],
  [
    "a scenario-only answer names the plan, event and out-of-pocket figure",
    () => {
      const summary = readInlineSummary(spec(scenario()));
      assert.equal(summary?.best, null);
      assert.equal(summary?.scenario?.plan, "Bonitas BonStart Plus");
      assert.equal(summary?.scenario?.scenario, "GP visit");
      assert.equal(summary?.scenario?.outOfPocketZar, 450);
    },
  ],
  [
    "a repeated card is projected from its state rows, not its $item props",
    () => {
      const repeated = {
        root: "main",
        elements: {
          main: {
            type: "SectionGrid",
            props: { title: "Options", columns: 1 },
            children: ["grid"],
          },
          grid: {
            type: "SectionGrid",
            props: { title: "", columns: 3 },
            repeat: { statePath: "/plans", key: "productId" },
            children: ["card"],
          },
          card: {
            type: "ProductComparisonCard",
            props: {
              productId: { $item: "productId" },
              category: "medical",
              provider: { $item: "provider" },
              name: { $item: "name" },
              monthlyZar: { $item: "monthlyZar" },
              finePrintCatch: { $item: "finePrintCatch" },
              rank: { $item: "rank" },
            },
          },
        },
        state: {
          plans: [
            {
              productId: "med-1",
              provider: "Medihelp",
              name: "MedMove",
              monthlyZar: 2730,
              finePrintCatch: "Catch one",
              rank: 1,
            },
            {
              productId: "med-2",
              provider: "Bonitas",
              name: "BonStart Plus",
              monthlyZar: 3260,
              finePrintCatch: "Catch two",
              rank: 2,
            },
          ],
        },
      };
      const summary = readInlineSummary(repeated);
      assert.equal(summary?.count, 2);
      assert.equal(summary?.best?.productId, "med-1");
      assert.equal(summary?.best?.monthlyZar, 2730);
      assert.equal(summary?.offers[1]?.finePrintCatch, "Catch two");
    },
  ],
  [
    "a malformed or dynamic card cannot become an inline answer",
    () => {
      assert.equal(
        readInlineSummary(
          spec(
            offer({ productId: "" }),
            offer({ monthlyZar: { $state: "/price" } }),
            offer({ category: "other" }),
          ),
        ),
        null,
      );
    },
  ],
  [
    "a prose metric stays available as a prose short answer",
    () => {
      const summary = readInlineSummary(
        spec(
          metric({
            value:
              "A waiting period is a set time during which you pay but cannot yet claim benefits.",
          }),
        ),
      );
      assert.equal(summary?.best, null);
      assert.equal(summary?.metrics.length, 1);
      assert.match(summary?.metrics[0]?.value ?? "", /^A waiting period/);
    },
  ],
  [
    "the catch is copied character for character, including long text",
    () => {
      const catchText =
        "A long catch with R2 040 in it, waiting periods and a 20% co-payment on specialists.";
      const summary = readInlineSummary(spec(offer({ finePrintCatch: catchText })));
      assert.equal(summary?.best?.finePrintCatch, catchText);
    },
  ],
];

describe("inline answer", () => {
  for (const [name, fn] of CASES) {
    it(name, fn);
  }
});
