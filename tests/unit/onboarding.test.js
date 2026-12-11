// The opening setup's calibration: validated reads from the URL and device
// storage, and the prompt it builds. Malformed values fall back to the
// entry-chip baselines instead of breaking the surface.
import { describe, it } from "vitest";
import assert from "node:assert/strict";

import {
  DEFAULT_ONBOARDING_CALIBRATION,
  EMPTY_ONBOARDING_METRICS,
  ONBOARDING_METRICS_STORAGE_KEY,
  ONBOARDING_STORAGE_KEY,
  parseOnboardingMetrics,
  readOnboardingMetrics,
  recordOnboardingMetric,
  calibrationToSearchParams,
  onboardingPrompt,
  onboardingToIntakeAnswers,
  parseOnboardingParams,
  parseStoredOnboarding,
  readStoredOnboarding,
  resolveCalibration,
  writeStoredOnboarding,
} from "@/lib/onboarding";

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

describe("onboarding params", () => {
  it("parses the documented medical snapshot", () => {
    const cal = parseOnboardingParams("?category=medical&adults=2&children=2");
    assert.equal(cal.category, "medical");
    assert.equal(cal.adults, 2);
    assert.equal(cal.children, 2);
  });

  it("returns null without a valid category", () => {
    assert.equal(parseOnboardingParams("?adults=2"), null);
    assert.equal(parseOnboardingParams("?category=home"), null);
    assert.equal(parseOnboardingParams(""), null);
  });

  it("clamps out-of-range values to the engine schemas", () => {
    const cal = parseOnboardingParams("?category=loan&amount=99999999&term=1");
    assert.equal(cal.amountZar, 500_000);
    assert.equal(cal.termMonths, 6);
    const medical = parseOnboardingParams("?category=medical&adults=0&children=99");
    assert.equal(medical.adults, 1);
    assert.equal(medical.children, 10);
  });

  it("round-trips each category through its own params only", () => {
    const car = resolveCalibration({ category: "car", valueZar: 400_000, catches: ["excess"] });
    const carParams = calibrationToSearchParams(car);
    assert.equal(carParams.get("value"), "400000");
    assert.equal(carParams.get("amount"), null);
    assert.deepEqual(parseOnboardingParams(carParams), car);

    const loan = resolveCalibration({ category: "loan", amountZar: 20_000, termMonths: 12 });
    assert.deepEqual(parseOnboardingParams(calibrationToSearchParams(loan)), loan);

    const payoff = resolveCalibration({
      category: "card",
      cardIntent: "payoff",
      balanceZar: 10_000,
      paymentZar: 2_000,
      catches: ["fees"],
    });
    assert.deepEqual(parseOnboardingParams(calibrationToSearchParams(payoff)), payoff);
  });

  it("drops catches the category cannot lead with", () => {
    const cal = parseOnboardingParams("?category=medical&catches=initiation,network");
    assert.deepEqual(cal.catches, ["network"]);
  });
});

describe("stored onboarding", () => {
  it("round-trips done state and calibration", () => {
    const store = storage();
    const calibration = resolveCalibration({ category: "car", valueZar: 150_000 });
    assert.equal(writeStoredOnboarding(store, { done: true, calibration }), true);
    assert.deepEqual(readStoredOnboarding(store), { done: true, calibration });
  });

  it("returns null for missing, broken or shapeless values", () => {
    assert.equal(readStoredOnboarding(storage()), null);
    assert.equal(readStoredOnboarding(storage({ [ONBOARDING_STORAGE_KEY]: "{broken" })), null);
    assert.equal(readStoredOnboarding(storage({}, { refuse: true })), null);
    assert.equal(parseStoredOnboarding({ done: "yes" }), null);
    assert.equal(parseStoredOnboarding(null), null);
    assert.equal(
      writeStoredOnboarding(storage({}, { refuse: true }), { done: true, calibration: null }),
      false,
    );
  });

  it("keeps a skipped setup done with no calibration", () => {
    const store = storage();
    writeStoredOnboarding(store, { done: true, calibration: null });
    assert.deepEqual(readStoredOnboarding(store), { done: true, calibration: null });
  });
});

describe("onboarding prompt", () => {
  it("speaks the household, priority and catch picks for medical aid", () => {
    const prompt = onboardingPrompt(
      resolveCalibration({
        category: "medical",
        adults: 2,
        children: 2,
        priority: "zero-copayment",
        catches: ["network"],
      }),
    );
    assert.match(prompt, /Compare medical aid for 2 adults and 2 children\./);
    assert.match(prompt, /zero hospital co-payment/);
    assert.match(prompt, /Flag network hospital restrictions first\./);
  });

  it("carries the chosen figures for car, loan and both card intents", () => {
    assert.match(
      onboardingPrompt(resolveCalibration({ category: "car", valueZar: 400_000 })),
      /car worth R400\s000/,
    );
    assert.match(
      onboardingPrompt(
        resolveCalibration({ category: "loan", amountZar: 100_000, termMonths: 60 }),
      ),
      /personal loan of R100\s000 over 60 months/,
    );
    assert.match(
      onboardingPrompt(resolveCalibration({ category: "card", limitZar: 50_000 })),
      /credit cards with a R50\s000 limit/,
    );
    assert.match(
      onboardingPrompt(
        resolveCalibration({
          category: "card",
          cardIntent: "payoff",
          balanceZar: 5_000,
          paymentZar: 1_000,
        }),
      ),
      /I owe R5\s000 on a credit card, paying R1\s000 a month/,
    );
  });

  it("maps to the intake answers the engines already price", () => {
    assert.deepEqual(
      onboardingToIntakeAnswers(
        resolveCalibration({ category: "medical", adults: 3, children: 1 }),
      ),
      { adults: 3, children: 1 },
    );
    assert.deepEqual(
      onboardingToIntakeAnswers(resolveCalibration({ category: "car", valueZar: 150_000 })),
      { sumInsured: 150_000 },
    );
    assert.deepEqual(
      onboardingToIntakeAnswers(
        resolveCalibration({ category: "loan", amountZar: 20_000, termMonths: 12 }),
      ),
      { loanAmount: 20_000, loanTerm: 12 },
    );
    assert.deepEqual(
      onboardingToIntakeAnswers(
        resolveCalibration({
          category: "card",
          cardIntent: "payoff",
          balanceZar: 5_000,
          paymentZar: 1_000,
        }),
      ),
      { cardBalance: 5_000, cardPayment: 1_000 },
    );
  });

  it("counts the local funnel without storing any answers", () => {
    const store = storage();
    recordOnboardingMetric(store, "shown");
    recordOnboardingMetric(store, "step1");
    recordOnboardingMetric(store, "step2");
    recordOnboardingMetric(store, "skipped");
    assert.deepEqual(readOnboardingMetrics(store), {
      ...EMPTY_ONBOARDING_METRICS,
      shown: 1,
      step1: 1,
      step2: 1,
      skipped: 1,
    });
    assert.equal(store.data.has(ONBOARDING_METRICS_STORAGE_KEY), true);
  });

  it("sanitizes malformed metric counts and survives a refused store", () => {
    assert.deepEqual(
      parseOnboardingMetrics({ shown: -3, step2: 2.9, completed: "x", skipped: 1e12 }),
      { ...EMPTY_ONBOARDING_METRICS, step2: 2, skipped: 999_999 },
    );
    assert.deepEqual(parseOnboardingMetrics(null), EMPTY_ONBOARDING_METRICS);
    assert.deepEqual(
      readOnboardingMetrics(storage({}, { refuse: true })),
      EMPTY_ONBOARDING_METRICS,
    );
  });

  it("rides the entry-chip baselines by default", () => {
    assert.equal(DEFAULT_ONBOARDING_CALIBRATION.adults, 2);
    assert.equal(DEFAULT_ONBOARDING_CALIBRATION.children, 2);
    assert.equal(DEFAULT_ONBOARDING_CALIBRATION.valueZar, 250_000);
    assert.equal(DEFAULT_ONBOARDING_CALIBRATION.amountZar, 50_000);
    assert.equal(DEFAULT_ONBOARDING_CALIBRATION.termMonths, 36);
  });
});
