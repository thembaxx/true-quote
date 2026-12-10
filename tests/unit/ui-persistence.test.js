// The remembered view preferences and session drafts: validated reads from
// storage (a malformed value falls back instead of breaking the surface),
// and the what-if draft helpers that keep one turn's tweaks for the session.
import { describe, it } from "vitest";
import assert from "node:assert/strict";

import {
  CADENCE_STORAGE_KEY,
  DIFFERENCES_ONLY_STORAGE_KEY,
  parseCadencePreference,
  parseDifferencesOnlyPreference,
  readCadencePreference,
  readDifferencesOnlyPreference,
} from "@/lib/ui-preferences";
import {
  PROFILE_SESSION_KEY,
  parseStoredProfile,
  readStoredProfile,
  writeStoredProfile,
} from "@/lib/profile";
import {
  draftNullableNumber,
  draftNumber,
  draftString,
  liveDraftKey,
} from "@/components/live/useLiveDraft";
import { DEFAULT_PROFILE } from "@/lib/profile";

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
    removeItem: (key) => data.delete(key),
  };
}

describe("cadence preference", () => {
  it("accepts only monthly and annual", () => {
    assert.equal(parseCadencePreference("monthly"), "monthly");
    assert.equal(parseCadencePreference("annual"), "annual");
    assert.equal(parseCadencePreference("yearly"), null);
    assert.equal(parseCadencePreference(12), null);
    assert.equal(parseCadencePreference(null), null);
  });

  it("reads the stored value and survives a refused store", () => {
    assert.equal(readCadencePreference(storage({ [CADENCE_STORAGE_KEY]: "annual" })), "annual");
    assert.equal(readCadencePreference(storage()), null);
    assert.equal(readCadencePreference(storage({}, { refuse: true })), null);
  });
});

describe("differences-only preference", () => {
  it("accepts only the stored booleans", () => {
    assert.equal(parseDifferencesOnlyPreference("true"), true);
    assert.equal(parseDifferencesOnlyPreference("false"), false);
    assert.equal(parseDifferencesOnlyPreference("yes"), null);
    assert.equal(parseDifferencesOnlyPreference(true), null);
  });

  it("reads the stored value under its own key", () => {
    assert.equal(
      readDifferencesOnlyPreference(storage({ [DIFFERENCES_ONLY_STORAGE_KEY]: "false" })),
      false,
    );
    assert.equal(readDifferencesOnlyPreference(storage()), null);
  });
});

describe("stored profile", () => {
  it("round-trips a household's details through session storage", () => {
    const store = storage();
    const profile = {
      ...DEFAULT_PROFILE,
      location: "Gauteng",
      selfEmployed: true,
      chronicMonthlyZar: 800,
      dateOfBirth: "1990-05-01",
      monthlyIncomeZar: 35000,
      adults: 2,
      children: 3,
    };
    assert.equal(writeStoredProfile(store, profile), true);
    assert.equal(store.data.has(PROFILE_SESSION_KEY), true);
    assert.deepEqual(readStoredProfile(store), profile);
  });

  it("falls back field by field instead of trusting malformed values", () => {
    assert.deepEqual(
      parseStoredProfile({
        location: "Western Cape",
        selfEmployed: "yes",
        chronicMonthlyZar: -5,
        dateOfBirth: 42,
        monthlyIncomeZar: Number.NaN,
        adults: 0,
        children: 1.5,
      }),
      { ...DEFAULT_PROFILE, location: "Western Cape" },
    );
    assert.deepEqual(parseStoredProfile("not an object"), { ...DEFAULT_PROFILE });
    assert.deepEqual(parseStoredProfile(null), { ...DEFAULT_PROFILE });
  });

  it("returns null when nothing was kept or the JSON is broken", () => {
    assert.equal(readStoredProfile(storage()), null);
    assert.equal(readStoredProfile(storage({ [PROFILE_SESSION_KEY]: "{broken" })), null);
    assert.equal(writeStoredProfile(storage({}, { refuse: true }), DEFAULT_PROFILE), false);
  });
});

describe("what-if draft helpers", () => {
  it("keys a draft by turn, and has none without one", () => {
    assert.equal(liveDraftKey("turn-1", "medical"), "truequote.whatif.turn-1.medical");
    assert.equal(liveDraftKey(null, "medical"), null);
    assert.equal(liveDraftKey(undefined, "medical"), null);
  });

  it("clamps a stored number into range and falls back when malformed", () => {
    assert.equal(draftNumber({ budget: 3000 }, "budget", 1000, 500, 25000), 3000);
    assert.equal(draftNumber({ budget: 99999 }, "budget", 1000, 500, 25000), 25000);
    assert.equal(draftNumber({ budget: "3000" }, "budget", 1000, 500, 25000), 1000);
    assert.equal(draftNumber(null, "budget", 1000, 500, 25000), 1000);
  });

  it("keeps an explicitly stored budget-off as off", () => {
    assert.equal(draftNullableNumber({ budget: null }, "budget", 3000, 500, 25000), null);
    assert.equal(draftNullableNumber({ budget: 4000 }, "budget", null, 500, 25000), 4000);
    assert.equal(draftNullableNumber({}, "budget", null, 500, 25000), null);
    assert.equal(draftNullableNumber(null, "budget", 3000, 500, 25000), 3000);
  });

  it("keeps a stored selection only when it is a string", () => {
    assert.equal(draftString({ selectedId: "plan-a" }, "selectedId", null), "plan-a");
    assert.equal(draftString({ selectedId: 9 }, "selectedId", null), null);
    assert.equal(draftString(null, "selectedId", "plan-b"), "plan-b");
  });
});
