// The remembered last ask: validated reads/writes (a malformed or refused
// store falls back to no fast path instead of breaking the entry surface).
import { describe, it } from "vitest";
import assert from "node:assert/strict";

import {
  LAST_ASK_STORAGE_KEY,
  MAX_LAST_ASK_LENGTH,
  parseLastAsk,
  readLastAsk,
  writeLastAsk,
} from "@/lib/last-ask";

/** Minimal Web Storage, with an optional failure mode. */
function storage(initial = {}, { refuse = false } = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => {
      if (refuse) throw new Error("denied");
      return data.has(key) ? data.get(key) : null;
    },
    setItem: (key, value) => {
      if (refuse) throw new Error("denied");
      data.set(key, String(value));
    },
  };
}

describe("last ask", () => {
  it("accepts a trimmed non-empty ask within the length cap", () => {
    assert.equal(
      parseLastAsk("  Compare medical aid for 2 adults  "),
      "Compare medical aid for 2 adults",
    );
    assert.equal(parseLastAsk(""), null);
    assert.equal(parseLastAsk("   "), null);
    assert.equal(parseLastAsk(42), null);
    assert.equal(parseLastAsk(null), null);
    assert.equal(parseLastAsk("x".repeat(MAX_LAST_ASK_LENGTH + 1)), null);
  });

  it("round-trips through storage and survives a refused store", () => {
    const store = storage();
    assert.equal(writeLastAsk(store, "Compare car cover for a car worth R250 000."), true);
    assert.equal(readLastAsk(store), "Compare car cover for a car worth R250 000.");
    assert.equal(readLastAsk(storage()), null);
    assert.equal(readLastAsk(storage({}, { refuse: true })), null);
    assert.equal(writeLastAsk(storage({}, { refuse: true }), "Compare medical aid."), false);
    assert.equal(writeLastAsk(store, "   "), false);
    assert.equal(
      store.data.get(LAST_ASK_STORAGE_KEY),
      "Compare car cover for a car worth R250 000.",
    );
  });
});
