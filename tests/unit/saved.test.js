// The compare shelf's rules, asserted on the live module: ordering, de-duplication,
// the cap, the per-category spread and the defensive read from storage.
// Run with `node scripts/saved-quotes-check.mjs` or through `pnpm check`.
// No browser, no model, no network.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import {
  MAX_SAVED_QUOTES,
  SAVED_QUOTE_TTL_MS,
  addSavedQuote,
  groupSavedQuotes,
  readSavedQuotes,
  removeSavedQuote,
  savedQuoteKey,
  savedQuotesStorageKey,
  updateSavedQuotes,
  writeSavedQuotes,
} from "@/lib/saved-quotes";

const NOW = Date.now();

const quote = (overrides = {}) => ({
  productId: "plan-a",
  category: "medical",
  provider: "Scheme",
  name: "Plan A",
  monthlyZar: 1000,
  savedAt: NOW,
  ...overrides,
});

/** Minimal Web Storage, with an optional failure mode. */
function storage(initial = {}, { refuseWrite = false } = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      if (refuseWrite) throw new Error("quota exceeded");
      data.set(key, String(value));
    },
    removeItem: (key) => data.delete(key),
  };
}

const CASES = [
  [
    "a save lands at the front",
    () => {
      const list = addSavedQuote([quote({ productId: "old", savedAt: 2 })], quote());
      assert.equal(list[0].productId, "plan-a");
      assert.equal(list.length, 2);
    },
  ],
  [
    "saving the same offer again moves it to the front without a duplicate",
    () => {
      const first = addSavedQuote([], quote({ monthlyZar: 1000 }));
      const second = addSavedQuote(first, quote({ monthlyZar: 1200, savedAt: 5 }));
      assert.equal(second.length, 1);
      assert.equal(second[0].monthlyZar, 1200);
      assert.equal(second[0].savedAt, 5);
    },
  ],
  [
    "the same product in another category is a separate row",
    () => {
      const list = addSavedQuote(
        addSavedQuote([], quote({ category: "medical" })),
        quote({ category: "insurance" }),
      );
      assert.equal(list.length, 2);
    },
  ],
  [
    "the shelf stops at the maximum",
    () => {
      let list = [];
      for (let index = 0; index < MAX_SAVED_QUOTES + 3; index += 1) {
        list = addSavedQuote(list, quote({ productId: `plan-${index}`, savedAt: index }));
      }
      assert.equal(list.length, MAX_SAVED_QUOTES);
      assert.equal(list[0].productId, `plan-${MAX_SAVED_QUOTES + 2}`);
    },
  ],
  [
    "removing one key leaves the others",
    () => {
      const a = quote({ productId: "a" });
      const b = quote({ productId: "b" });
      const left = removeSavedQuote([a, b], savedQuoteKey(a));
      assert.deepEqual(
        left.map((item) => item.productId),
        ["b"],
      );
    },
  ],
  [
    "groups sort each category cheapest first",
    () => {
      const [group] = groupSavedQuotes([
        quote({ productId: "dear", monthlyZar: 1500 }),
        quote({ productId: "cheap", monthlyZar: 900 }),
      ]);
      assert.deepEqual(
        group.quotes.map((item) => item.productId),
        ["cheap", "dear"],
      );
      assert.equal(group.cheapest.productId, "cheap");
      assert.equal(group.dearest.productId, "dear");
    },
  ],
  [
    "the spread is dearest minus cheapest",
    () => {
      const [group] = groupSavedQuotes([
        quote({ productId: "a", monthlyZar: 900 }),
        quote({ productId: "b", monthlyZar: 1200 }),
      ]);
      assert.equal(group.spreadZar, 300);
    },
  ],
  [
    "a single quote has no spread",
    () => {
      const [group] = groupSavedQuotes([quote()]);
      assert.equal(group.spreadZar, 0);
      assert.equal(group.quotes.length, 1);
    },
  ],
  [
    "groups keep the desk's category order",
    () => {
      const groups = groupSavedQuotes([
        quote({ category: "credit", productId: "loan" }),
        quote({ category: "medical", productId: "plan" }),
      ]);
      assert.deepEqual(
        groups.map((group) => group.category),
        ["medical", "credit"],
      );
    },
  ],
  [
    "equal prices keep the newer save first",
    () => {
      const [group] = groupSavedQuotes([
        quote({ productId: "older", savedAt: 1 }),
        quote({ productId: "newer", savedAt: 9 }),
      ]);
      assert.equal(group.quotes[0].productId, "newer");
    },
  ],
  [
    "a stored shelf round-trips, minus the decision credential",
    () => {
      const store = storage();
      const list = addSavedQuote([], quote({ decisionId: "decision-1" }));
      assert.equal(writeSavedQuotes(store, list), true);
      const read = readSavedQuotes(store);
      assert.equal(read.length, 1);
      assert.equal(read[0].decisionId, undefined);
      const { decisionId: _dropped, ...expected } = list[0];
      assert.deepEqual(read[0], expected);
      assert.equal(store.getItem("truequote.saved").includes("decision-1"), false);
    },
  ],
  [
    "an undated legacy row is dropped, not kept forever",
    () => {
      const store = storage();
      writeSavedQuotes(store, [quote({ savedAt: 0 })]);
      assert.deepEqual(readSavedQuotes(store, NOW), []);
    },
  ],
  [
    "the shelf is device-wide, not per tab",
    () => {
      const store = storage();
      writeSavedQuotes(store, [quote()]);
      assert.equal(readSavedQuotes(store).length, 1);
    },
  ],
  [
    "a quote past its retention window is dropped",
    () => {
      const store = storage();
      writeSavedQuotes(store, [quote({ savedAt: NOW - SAVED_QUOTE_TTL_MS - 1 })]);
      assert.deepEqual(readSavedQuotes(store, NOW), []);
    },
  ],
  [
    "corrupt JSON reads as empty",
    () => {
      const store = storage({ [savedQuotesStorageKey()]: "{oops" });
      assert.deepEqual(readSavedQuotes(store), []);
    },
  ],
  [
    "a row without a price is dropped",
    () => {
      const store = storage({
        [savedQuotesStorageKey()]: JSON.stringify([{ ...quote(), monthlyZar: "lots" }]),
      });
      assert.deepEqual(readSavedQuotes(store), []);
    },
  ],
  [
    "duplicate stored rows are collapsed",
    () => {
      const store = storage({
        [savedQuotesStorageKey()]: JSON.stringify([quote(), quote()]),
      });
      assert.equal(readSavedQuotes(store).length, 1);
    },
  ],
  [
    "an empty shelf removes the key",
    () => {
      const store = storage({ [savedQuotesStorageKey()]: "[]" });
      writeSavedQuotes(store, []);
      assert.equal(store.data.has(savedQuotesStorageKey()), false);
    },
  ],
  [
    "a refused store returns false without throwing",
    () => {
      const store = storage({}, { refuseWrite: true });
      assert.equal(writeSavedQuotes(store, [quote()]), false);
    },
  ],
  [
    "the evidence survives the round trip",
    () => {
      const store = storage();
      const list = [quote({ evidence: { kind: "turn", turnId: "turn-1" } })];
      writeSavedQuotes(store, list);
      assert.deepEqual(readSavedQuotes(store)[0].evidence, {
        kind: "turn",
        turnId: "turn-1",
      });
    },
  ],
  [
    "live credit evidence keeps its engine kind through the round trip",
    () => {
      const store = storage();
      const evidence = {
        kind: "live",
        category: "credit",
        liveKind: "home-loan",
        inputs: { principalZar: 2000000, termMonths: 240 },
      };
      writeSavedQuotes(store, [quote({ evidence })]);
      assert.deepEqual(readSavedQuotes(store)[0].evidence, evidence);

      const bogus = storage({
        [savedQuotesStorageKey()]: JSON.stringify([
          quote({
            evidence: {
              kind: "live",
              category: "credit",
              liveKind: "payday",
              inputs: { principalZar: 1000 },
            },
          }),
        ]),
      });
      const kept = readSavedQuotes(bogus)[0].evidence;
      assert.equal(kept.kind, "live");
      assert.equal(kept.liveKind, undefined, "an unknown liveKind must not survive");
    },
  ],
  [
    "malformed evidence is dropped but the quote stays",
    () => {
      const store = storage({
        [savedQuotesStorageKey()]: JSON.stringify([quote({ evidence: { kind: "turn" } })]),
      });
      const [kept] = readSavedQuotes(store);
      assert.equal(kept.productId, "plan-a");
      assert.equal(kept.evidence, undefined);
    },
  ],
];

describe("saved quotes", () => {
  it("preserves both saves when two tabs started with an empty shelf", () => {
    const store = storage();
    const a = quote();
    const b = quote({ productId: "plan-b" });
    updateSavedQuotes(store, (latest) => addSavedQuote(latest, a));
    updateSavedQuotes(store, (latest) => addSavedQuote(latest, b));
    assert.deepEqual(readSavedQuotes(store), [b, a]);
  });

  it("does not restore a removed quote when a second tab saves another", () => {
    const store = storage();
    const a = quote();
    const b = quote({ productId: "plan-b" });
    writeSavedQuotes(store, [a]);
    updateSavedQuotes(store, (latest) => removeSavedQuote(latest, savedQuoteKey(a)));
    updateSavedQuotes(store, (latest) => addSavedQuote(latest, b));
    assert.deepEqual(readSavedQuotes(store), [b]);
  });

  for (const [name, fn] of CASES) {
    it(name, fn);
  }
});
