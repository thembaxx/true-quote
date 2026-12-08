// Every rate row is dated, and a stale row fails here instead of pricing a
// new year at old rates. Published rows must cite a publisher document;
// indicative rows must say so (null source) and stay inside their review
// window. Also pins the store-mode classification /api/health reports.
// Run with `pnpm check:freshness`. No model, no network, no build.

import "./lib/alias-hooks.mjs";
import assert from "node:assert/strict";
import { fileURLToPath, pathToFileURL } from "node:url";

const { MEDICAL_PLANS } = await import("../src/lib/data/medical-schemes.ts");
const { INSURANCE_PLANS } = await import("../src/lib/data/insurance-plans.ts");
const { CREDIT_OFFERS } = await import("../src/lib/data/credit-offers.ts");
const {
  INDICATIVE_2026_META,
  INDICATIVE_REVIEW_WINDOW_MONTHS,
  indicativeDatasetIsCurrent,
  isPublishedRateCard,
  publishedRateCardIsCurrent,
  rateCardFreshness,
  rateCardStaleFrom,
} = await import("../src/lib/data/rate-card.ts");
const { searchInsurance } = await import("../src/lib/engine/insurance.ts");
const { creditOption, searchCredit } = await import("../src/lib/engine/credit.ts");
const { storeModeFor } = await import("../src/lib/data-dir.ts");

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function assertDated(row, label) {
  assert.match(row.effectiveFrom, DATE, `${label}: effectiveFrom`);
  assert.ok(row.rateCardVersion.length > 0, `${label}: rateCardVersion`);
}

const CASES = [
  [
    "every medical row is published, dated and sourced",
    () => {
      for (const plan of MEDICAL_PLANS) {
        assertDated(plan, plan.id);
        assert.ok(isPublishedRateCard(plan), `${plan.id}: not a published rate card`);
      }
    },
  ],
  [
    "every insurance row carries the indicative vintage and no invented source",
    () => {
      assert.ok(INSURANCE_PLANS.length > 0);
      for (const plan of INSURANCE_PLANS) {
        assertDated(plan, plan.id);
        assert.equal(plan.effectiveFrom, INDICATIVE_2026_META.effectiveFrom, plan.id);
        assert.equal(plan.rateCardVersion, INDICATIVE_2026_META.rateCardVersion, plan.id);
        assert.equal(plan.sourceUrl, null, `${plan.id}: indicative row cites a source`);
        assert.equal(isPublishedRateCard(plan), false, plan.id);
      }
    },
  ],
  [
    "every credit row carries the indicative vintage and no invented source",
    () => {
      assert.ok(CREDIT_OFFERS.length > 0);
      for (const offer of CREDIT_OFFERS) {
        assertDated(offer, offer.id);
        assert.equal(offer.effectiveFrom, INDICATIVE_2026_META.effectiveFrom, offer.id);
        assert.equal(offer.rateCardVersion, INDICATIVE_2026_META.rateCardVersion, offer.id);
        assert.equal(offer.sourceUrl, null, `${offer.id}: indicative row cites a source`);
        assert.equal(isPublishedRateCard(offer), false, offer.id);
      }
    },
  ],
  [
    "the indicative dataset is current inside its review window and stale past it",
    () => {
      assert.ok(
        indicativeDatasetIsCurrent(INDICATIVE_2026_META, new Date("2026-12-08T00:00:00Z")),
        "the Dec 2026 revalidation should still be inside its window",
      );
      assert.equal(
        indicativeDatasetIsCurrent(INDICATIVE_2026_META, new Date("2029-03-01T00:00:00Z")),
        false,
        "past the window the dataset must demand revalidation",
      );
      assert.equal(INDICATIVE_REVIEW_WINDOW_MONTHS, 24, "the window the stale probe above assumes");
    },
  ],
  [
    "a future or malformed vintage is never current",
    () => {
      const future = { ...INDICATIVE_2026_META, effectiveFrom: "2027-01-01" };
      assert.equal(indicativeDatasetIsCurrent(future, new Date("2026-12-08T00:00:00Z")), false);
      const malformed = { ...INDICATIVE_2026_META, effectiveFrom: "not-a-date" };
      assert.equal(indicativeDatasetIsCurrent(malformed, new Date("2026-12-08T00:00:00Z")), false);
    },
  ],
  [
    "insurance and credit results carry their rows' provenance",
    () => {
      const quotes = searchInsurance({
        product: "car",
        sumInsuredZar: 180000,
        ageYears: 40,
      }).quotes;
      assert.ok(quotes.length > 0);
      for (const quote of quotes) {
        const row = INSURANCE_PLANS.find((plan) => plan.id === quote.planId);
        assert.equal(quote.effectiveFrom, row.effectiveFrom, quote.planId);
        assert.equal(quote.rateCardVersion, row.rateCardVersion, quote.planId);
        assert.equal(quote.sourceUrl, row.sourceUrl, quote.planId);
      }
      const options = searchCredit({ principalZar: 50000, termMonths: 24 }).options;
      assert.ok(options.length > 0);
      for (const option of options) {
        const row = CREDIT_OFFERS.find((offer) => offer.id === option.offerId);
        assert.equal(option.effectiveFrom, row.effectiveFrom, option.offerId);
        assert.equal(option.rateCardVersion, row.rateCardVersion, option.offerId);
        assert.equal(option.sourceUrl, row.sourceUrl, option.offerId);
      }
      // A capped-fee re-derivation keeps the provenance of the row it priced.
      const repriced = creditOption({ ...CREDIT_OFFERS[0], initiationFeeZar: 5000 }, 50000, 24);
      assert.equal(repriced.effectiveFrom, CREDIT_OFFERS[0].effectiveFrom);
      assert.equal(repriced.sourceUrl, null);
    },
  ],
  [
    "the stale-from boundary matches each freshness rule",
    () => {
      // Published: the year after the effective year. Indicative: the first
      // day past the review window. These are the dates rate-cards reports.
      // Derived from the row so next year's refresh does not rewrite the test.
      const medicalYear = Number(MEDICAL_PLANS[0].effectiveFrom.slice(0, 4));
      assert.equal(
        rateCardStaleFrom(MEDICAL_PLANS[0]).toISOString().slice(0, 10),
        `${medicalYear + 1}-01-01`,
      );
      assert.equal(
        rateCardStaleFrom(INDICATIVE_2026_META).toISOString().slice(0, 10),
        "2029-01-01",
      );
      assert.equal(rateCardStaleFrom({ ...INDICATIVE_2026_META, effectiveFrom: "junk" }), null);
    },
  ],
  [
    "freshness status agrees with the predicates at every probe date",
    () => {
      const probes = [
        "2026-06-01",
        "2027-01-01",
        "2027-02-01",
        "2027-03-01",
        "2027-12-08",
        "2028-01-01",
        "2028-01-15",
        "2028-12-08",
        "2029-01-01",
        "2029-02-01",
      ];
      for (const meta of [MEDICAL_PLANS[0], INDICATIVE_2026_META]) {
        const predicate = isPublishedRateCard(meta)
          ? publishedRateCardIsCurrent
          : indicativeDatasetIsCurrent;
        for (const day of probes) {
          const now = new Date(`${day}T00:00:00Z`);
          assert.equal(
            rateCardFreshness(meta, now).status !== "stale",
            predicate(meta, now),
            `${meta.rateCardVersion} at ${day}`,
          );
        }
      }
      // Dec 2026: the refreshed medical cards run through 2027 and the
      // revalidated indicative vintage has just started its window.
      const dec = new Date("2026-12-08T00:00:00Z");
      assert.equal(rateCardFreshness(MEDICAL_PLANS[0], dec).status, "current");
      assert.equal(rateCardFreshness(INDICATIVE_2026_META, dec).status, "current");
      // A year later the medical cards are inside their horizon; the
      // indicative vintage has a year left. Two years on (Dec 2028) the
      // indicative vintage is the one due soon, lapsing 2029-01-01.
      const decNext = new Date("2027-12-08T00:00:00Z");
      assert.equal(rateCardFreshness(MEDICAL_PLANS[0], decNext).status, "due-soon");
      assert.equal(rateCardFreshness(INDICATIVE_2026_META, decNext).status, "current");
      const dec2028 = new Date("2028-12-08T00:00:00Z");
      assert.equal(rateCardFreshness(INDICATIVE_2026_META, dec2028).status, "due-soon");
      assert.equal(rateCardFreshness(INDICATIVE_2026_META, dec2028).daysUntilStale, 24);
      assert.equal(
        rateCardFreshness({ ...INDICATIVE_2026_META, effectiveFrom: "junk" }, dec).status,
        "stale",
      );
    },
  ],
  [
    "store mode names the temp fallback that /api/health reports as not ok",
    () => {
      assert.deepEqual(storeModeFor({ DATA_DIR: "/var/data" }), {
        mode: "configured",
        persistent: true,
      });
      assert.deepEqual(storeModeFor({}), { mode: "project", persistent: true });
      assert.deepEqual(storeModeFor({ VERCEL: "1" }), {
        mode: "temp-fallback",
        persistent: false,
      });
      // A configured directory wins even on a serverless host.
      assert.deepEqual(storeModeFor({ DATA_DIR: "/var/data", VERCEL: "1" }), {
        mode: "configured",
        persistent: true,
      });
    },
  ],
];

export async function run() {
  let failed = 0;
  const width = Math.max(...CASES.map(([name]) => name.length));

  console.log("freshness check");

  for (const [index, [name, check]] of CASES.entries()) {
    try {
      check();
      console.log(`  pass  ${String(index + 1).padStart(2)}. ${name.padEnd(width)}`);
    } catch (error) {
      failed += 1;
      console.log(`  FAIL  ${String(index + 1).padStart(2)}. ${name.padEnd(width)}`);
      console.log(`        ${error.message}`);
    }
  }

  console.log(`\n${CASES.length - failed}/${CASES.length} freshness rules held`);
  return { failed, total: CASES.length };
}

if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === pathToFileURL(fileURLToPath(import.meta.url)).href
) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
