// Saved checks: fingerprinting, counting, snoozing, keeping and device storage,
// asserted on the live module. Run with `pnpm check:checks` or through
// `pnpm check`. No browser, no model, no network.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import { formatZar } from "@/lib/engine/money";
import {
  MAX_SAVED_CHECKS,
  REPEAT_CHECK_SNOOZE_MS,
  REPEAT_CHECK_THRESHOLD,
  SAVED_CHECK_TTL_MS,
  clearAllSavedChecks,
  dismissRepeatCheck,
  emptySavedChecksState,
  fingerprintForToolCalls,
  isSavedCheck,
  markSavedCheckInvoked,
  offerForRecord,
  readSavedChecksState,
  recordRepeatTurn,
  removeSavedCheck,
  saveRepeatCheck,
  savedCheckAgeLabel,
  savedChecksStorageKey,
  writeSavedChecksState,
} from "@/lib/saved-checks";

const NOW = 1_700_000_000_000;

const medicalCall = (overrides = {}) => ({
  tool: "searchMedicalPlans",
  inputs: { adults: 2, children: 2, ...overrides },
});

const fingerprintOf = (...calls) => fingerprintForToolCalls(calls);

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

/** Counts one fingerprint up to `times` distinct turns at `now`. */
function countedState(times, { now = NOW, fingerprint = fingerprintOf(medicalCall()) } = {}) {
  let state = emptySavedChecksState();
  for (let index = 0; index < times; index += 1) {
    state = recordRepeatTurn(state, fingerprint, `turn-${index}`, now + index);
  }
  return state;
}

describe("saved-check fingerprints", () => {
  it("names a medical comparison by household shape alone", () => {
    const fingerprint = fingerprintOf(medicalCall());
    assert.equal(fingerprint.key, "medical:2:2");
    assert.equal(fingerprint.category, "medical");
    assert.equal(fingerprint.label, "Medical aid");
    assert.equal(fingerprint.detail, "2 adults · 2 children");
    assert.equal(fingerprint.fillText, "Compare medical aid for 2 adults and 2 children.");
  });

  it("ignores age, budget, child ages and provider lists", () => {
    const plain = fingerprintOf(medicalCall());
    const laden = fingerprintOf(
      medicalCall({
        ageYears: 63,
        maxMonthlyBudgetZar: 54321,
        childAges: [9, 13],
        providers: ["Discovery"],
        tiers: ["comprehensive"],
        limit: 5,
      }),
    );
    assert.deepEqual(laden, plain);
    assert.equal(JSON.stringify(laden).includes("54321"), false);
    assert.equal(JSON.stringify(laden).includes("63"), false);
  });

  it("keeps the yearly medical ask distinct from the monthly one", () => {
    const monthly = fingerprintOf(medicalCall());
    const yearly = fingerprintOf({
      tool: "planMedicalYear",
      inputs: { adults: 2, children: 2 },
    });
    assert.notEqual(yearly.key, monthly.key);
    assert.equal(yearly.label, "Medical aid for a year");
    assert.match(yearly.fillText, /^Price medical aid over twelve months/);
  });

  it("names insurance by product and sum insured, never by age", () => {
    const car = fingerprintOf({
      tool: "searchInsuranceQuotes",
      inputs: { product: "car", sumInsuredZar: 250000, ageYears: 41 },
    });
    assert.equal(car.key, "insurance:car:250000");
    assert.equal(car.label, "Car cover");
    assert.equal(car.fillText, `Compare car cover for ${formatZar(250000)} of cover.`);
    assert.equal(JSON.stringify(car).includes("41"), false);

    const life = fingerprintOf({
      tool: "searchInsuranceQuotes",
      inputs: { product: "life", sumInsuredZar: 1000000 },
    });
    assert.equal(life.label, "Life cover");
    assert.notEqual(life.key, car.key);
  });

  it("separates a personal loan from a home loan at the same numbers", () => {
    const inputs = { principalZar: 500000, termMonths: 240 };
    const personal = fingerprintOf({ tool: "calculateCreditOptions", inputs });
    const home = fingerprintOf({ tool: "calculateHomeLoanOptions", inputs });
    assert.equal(personal.label, "Personal loan");
    assert.equal(home.label, "Home loan");
    assert.notEqual(personal.key, home.key);
    assert.equal(
      personal.fillText,
      `Compare a personal loan of ${formatZar(500000)} over 240 months.`,
    );
  });

  it("names card asks by the tool that priced them", () => {
    const limit = fingerprintOf({
      tool: "searchCreditCards",
      inputs: { desiredLimitZar: 20000 },
    });
    assert.equal(limit.key, "credit:credit-card:20000");
    assert.equal(
      limit.fillText,
      `Find credit cards that can offer a ${formatZar(20000)} credit limit.`,
    );

    const payoff = fingerprintOf({
      tool: "calculateCreditCardOptions",
      inputs: { balanceZar: 15000, monthlyPaymentZar: 1500 },
    });
    assert.equal(payoff.key, "credit:card-balance:15000:1500");
    assert.equal(payoff.label, "Credit card balance");
  });

  it("names a household total with the lines it carried", () => {
    const fingerprint = fingerprintOf({
      tool: "planHousehold",
      inputs: {
        adults: 2,
        children: 1,
        monthlyBudgetZar: 15000,
        insurance: { product: "car", sumInsuredZar: 250000, ageYears: 40 },
        loan: { principalZar: 50000, termMonths: 36 },
      },
    });
    assert.equal(fingerprint.category, "household");
    assert.equal(fingerprint.detail, "2 adults · 1 child · Medical aid + insurance + loan");
    assert.equal(JSON.stringify(fingerprint).includes("15000"), false);
  });

  it("prefers the household ask over a single-category search in the same turn", () => {
    const fingerprint = fingerprintOf(medicalCall(), {
      tool: "planHousehold",
      inputs: { adults: 2, children: 2, monthlyBudgetZar: 9000 },
    });
    assert.equal(fingerprint.category, "household");
  });

  it("returns null when no priced tool ran or its slots are missing", () => {
    assert.equal(fingerprintForToolCalls([]), null);
    assert.equal(
      fingerprintOf({ tool: "simulateOutOfPocket", inputs: { planId: "x", scenario: "gp_visit" } }),
      null,
    );
    assert.equal(fingerprintOf({ tool: "searchMedicalPlans", inputs: { adults: 2 } }), null);
    assert.equal(
      fingerprintOf({
        tool: "searchInsuranceQuotes",
        inputs: { product: "boat", sumInsuredZar: 1 },
      }),
      null,
    );
  });
});

describe("repeat counting and the offer", () => {
  it("ignores the first turn replayed after 51 distinct turns and a reload", () => {
    const fingerprint = fingerprintOf(medicalCall());
    const state = countedState(51);
    const store = storage();
    assert.equal(writeSavedChecksState(store, state), true);
    const restored = readSavedChecksState(store, NOW + 51);
    for (const snapshot of [state, restored]) {
      assert.equal(snapshot.records[fingerprint.key].count, 51);
      assert.equal(recordRepeatTurn(snapshot, fingerprint, "turn-0", NOW + 52), snapshot);
    }
  });

  it("counts a turn once, however often it is recorded", () => {
    const fingerprint = fingerprintOf(medicalCall());
    const once = recordRepeatTurn(emptySavedChecksState(), fingerprint, "turn-1", NOW);
    const again = recordRepeatTurn(once, fingerprint, "turn-1", NOW + 1000);
    assert.equal(again, once);
    assert.equal(once.records[fingerprint.key].count, 1);
  });

  it("offers only at the threshold, and only for that fingerprint", () => {
    const fingerprint = fingerprintOf(medicalCall());
    const below = countedState(REPEAT_CHECK_THRESHOLD - 1);
    assert.equal(offerForRecord(below, fingerprint.key, NOW), null);

    const at = countedState(REPEAT_CHECK_THRESHOLD);
    const offered = offerForRecord(at, fingerprint.key, NOW + 10);
    assert.equal(offered?.count, REPEAT_CHECK_THRESHOLD);
    assert.equal(offerForRecord(at, "medical:9:9", NOW), null);
  });

  it("snoozes a dismissed offer for the window, then may offer again", () => {
    const fingerprint = fingerprintOf(medicalCall());
    const counted = countedState(REPEAT_CHECK_THRESHOLD);
    const dismissed = dismissRepeatCheck(counted, fingerprint.key, NOW);
    assert.equal(offerForRecord(dismissed, fingerprint.key, NOW + 1000), null);
    assert.equal(
      offerForRecord(dismissed, fingerprint.key, NOW + REPEAT_CHECK_SNOOZE_MS - 1),
      null,
    );
    assert.equal(
      offerForRecord(dismissed, fingerprint.key, NOW + REPEAT_CHECK_SNOOZE_MS + 1)?.key,
      fingerprint.key,
    );
  });

  it("keeps the stored shape to slots and counts, with no extra fields", () => {
    const state = countedState(1);
    const record = Object.values(state.records)[0];
    assert.deepEqual(Object.keys(record).sort(), [
      "category",
      "count",
      "countedTurnIds",
      "detail",
      "dismissedAt",
      "fillText",
      "key",
      "label",
      "lastSeenAt",
    ]);
  });
});

describe("keeping and removing a check", () => {
  it("saves once, newest first, and hides the offer while kept", () => {
    const fingerprint = fingerprintOf(medicalCall());
    let state = countedState(REPEAT_CHECK_THRESHOLD);
    state = saveRepeatCheck(state, fingerprint.key, NOW + 1);
    assert.equal(isSavedCheck(state, fingerprint.key), true);
    assert.equal(offerForRecord(state, fingerprint.key, NOW + 2), null);

    const resaved = saveRepeatCheck(state, fingerprint.key, NOW + 2);
    assert.equal(resaved.checks.length, 1);
    assert.equal(resaved.checks[0].savedAt, NOW + 2);
  });

  it("stops at the maximum kept checks", () => {
    let state = emptySavedChecksState();
    for (let index = 0; index < MAX_SAVED_CHECKS + 2; index += 1) {
      const fingerprint = fingerprintOf({
        tool: "calculateCreditOptions",
        inputs: { principalZar: 10000 + index * 1000, termMonths: 36 },
      });
      state = recordRepeatTurn(state, fingerprint, `turn-${index}`, NOW);
      state = saveRepeatCheck(state, fingerprint.key, NOW);
    }
    assert.equal(state.checks.length, MAX_SAVED_CHECKS);
    assert.equal(state.checks[0].key, "credit:personal-loan:17000:36");
  });

  it("undo removes the check and snoozes instead of re-offering", () => {
    const fingerprint = fingerprintOf(medicalCall());
    let state = saveRepeatCheck(countedState(REPEAT_CHECK_THRESHOLD), fingerprint.key, NOW);
    state = removeSavedCheck(state, fingerprint.key, NOW + 5);
    assert.equal(isSavedCheck(state, fingerprint.key), false);
    assert.equal(offerForRecord(state, fingerprint.key, NOW + 6), null);
  });

  it("clear all forgets counts, kept checks and the invoked flag", () => {
    const fingerprint = fingerprintOf(medicalCall());
    let state = saveRepeatCheck(countedState(REPEAT_CHECK_THRESHOLD), fingerprint.key, NOW);
    state = markSavedCheckInvoked(state);
    assert.deepEqual(clearAllSavedChecks(), emptySavedChecksState());
    assert.equal(isSavedCheck(clearAllSavedChecks(), fingerprint.key), false);
  });

  it("labels kept ages in relative days, then a UTC date", () => {
    assert.equal(savedCheckAgeLabel(NOW, NOW), "saved today");
    assert.equal(savedCheckAgeLabel(NOW - 1000, NOW), "saved today");
    assert.equal(savedCheckAgeLabel(NOW + 5000, NOW), "saved today");
    assert.equal(savedCheckAgeLabel(NOW - 24 * 60 * 60 * 1000, NOW), "saved yesterday");
    assert.equal(savedCheckAgeLabel(NOW - 3 * 24 * 60 * 60 * 1000, NOW), "saved 3 days ago");
    const old = Date.UTC(2026, 0, 12);
    assert.equal(savedCheckAgeLabel(old, old + 40 * 24 * 60 * 60 * 1000), "saved 12 Jan 2026");
  });

  it("records first invocation once", () => {
    const invoked = markSavedCheckInvoked(emptySavedChecksState());
    assert.equal(invoked.invoked, true);
    assert.equal(markSavedCheckInvoked(invoked), invoked);
  });
});

describe("saved-check storage", () => {
  it("round-trips through storage", () => {
    const fingerprint = fingerprintOf(medicalCall());
    let state = saveRepeatCheck(countedState(REPEAT_CHECK_THRESHOLD), fingerprint.key, NOW);
    state = markSavedCheckInvoked(state);
    const store = storage();
    assert.equal(writeSavedChecksState(store, state), true);
    assert.deepEqual(readSavedChecksState(store, NOW + 1000), state);
  });

  it("removes the key once nothing is kept or counted", () => {
    const store = storage({ [savedChecksStorageKey()]: "{}" });
    assert.equal(writeSavedChecksState(store, emptySavedChecksState()), true);
    assert.equal(store.getItem(savedChecksStorageKey()), null);
  });

  it("reports a refused write without throwing", () => {
    const state = countedState(1);
    assert.equal(writeSavedChecksState(storage({}, { refuseWrite: true }), state), false);
  });

  it("drops malformed and expired rows on read", () => {
    const fingerprint = fingerprintOf(medicalCall());
    const fresh = countedState(1);
    const record = fresh.records[fingerprint.key];
    const payload = JSON.stringify({
      records: {
        [fingerprint.key]: record,
        expired: { ...record, key: "medical:1:0", lastSeenAt: NOW - SAVED_CHECK_TTL_MS - 1 },
        broken: { key: 42 },
      },
      checks: [
        {
          key: fingerprint.key,
          category: "medical",
          label: "Medical aid",
          detail: "2 adults · 2 children",
          fillText: "Compare medical aid for 2 adults and 2 children.",
          savedAt: NOW - SAVED_CHECK_TTL_MS - 1,
        },
        { nope: true },
      ],
      invoked: "yes",
    });
    const read = readSavedChecksState(storage({ [savedChecksStorageKey()]: payload }), NOW);
    assert.deepEqual(Object.keys(read.records), [fingerprint.key]);
    assert.deepEqual(read.checks, []);
    assert.equal(read.invoked, false);
  });

  it("never throws on garbage storage", () => {
    assert.deepEqual(
      readSavedChecksState(storage({ [savedChecksStorageKey()]: "not json" }), NOW),
      emptySavedChecksState(),
    );
  });
});
