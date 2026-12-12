// Freshness boundaries: every rate-card rule evaluated the day before, the
// day of, and the day after it lapses. A stale row that silently reads as
// current is an invented live price, so the boundaries are pinned against
// both the predicates and the ops-audit drafts that surface them.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import {
  indicativeDatasetIsCurrent,
  publishedRateCardIsCurrent,
  rateCardFreshness,
  rateCardStaleFrom,
} from "@/lib/data/rate-card";
import { buildOpsReport } from "@/lib/ops-audit";

const published = (effectiveFrom) => ({
  effectiveFrom,
  rateCardVersion: "2027 contributions",
  sourceUrl: "https://example.co.za/rates.pdf",
});
const indicative = (effectiveFrom) => ({
  effectiveFrom,
  rateCardVersion: "Indicative dataset, revalidated",
  sourceUrl: null,
});
const at = (iso) => new Date(`${iso}T00:00:00Z`);
const statusAt = (meta, iso) => rateCardFreshness(meta, at(iso)).status;

const CASES = [
  [
    "a published card lapses at the turn of the calendar year, not its anniversary",
    () => {
      const meta = published("2027-01-01");
      assert.equal(rateCardStaleFrom(meta).toISOString().slice(0, 10), "2028-01-01");
      assert.equal(publishedRateCardIsCurrent(meta, at("2027-12-31")), true);
      assert.equal(publishedRateCardIsCurrent(meta, at("2028-01-01")), false);
      assert.equal(statusAt(meta, "2027-10-02"), "current"); // 91 days to lapse
      assert.equal(statusAt(meta, "2027-10-03"), "due-soon"); // exactly 90
      assert.equal(statusAt(meta, "2027-12-31"), "due-soon");
      assert.equal(statusAt(meta, "2028-01-01"), "stale");
      assert.equal(statusAt(meta, "2028-06-01"), "stale");
    },
  ],
  [
    "an April scheme-year card still lapses in January (calendar rule pinned)",
    () => {
      const meta = published("2026-04-01");
      assert.equal(rateCardStaleFrom(meta).toISOString().slice(0, 10), "2027-01-01");
      assert.equal(statusAt(meta, "2026-12-31"), "due-soon");
      assert.equal(statusAt(meta, "2027-01-01"), "stale");
    },
  ],
  [
    "a future-dated published card is current, never stale",
    () => {
      const meta = published("2029-01-01");
      assert.equal(publishedRateCardIsCurrent(meta, at("2026-06-01")), true);
      assert.equal(statusAt(meta, "2026-06-01"), "current");
    },
  ],
  [
    "an indicative vintage is current for exactly its 24-month review window",
    () => {
      const meta = indicative("2026-12-01");
      assert.equal(rateCardStaleFrom(meta).toISOString().slice(0, 10), "2029-01-01");
      assert.equal(indicativeDatasetIsCurrent(meta, at("2026-12-01")), true);
      assert.equal(indicativeDatasetIsCurrent(meta, at("2028-12-31")), true);
      assert.equal(indicativeDatasetIsCurrent(meta, at("2029-01-01")), false);
      assert.equal(statusAt(meta, "2028-10-02"), "current"); // 91 days to lapse
      assert.equal(statusAt(meta, "2028-10-03"), "due-soon"); // exactly 90
      assert.equal(statusAt(meta, "2028-12-31"), "due-soon");
      assert.equal(statusAt(meta, "2029-01-01"), "stale");
    },
  ],
  [
    "an indicative vintage dated in the future is not current yet",
    () => {
      const meta = indicative("2027-06-01");
      assert.equal(indicativeDatasetIsCurrent(meta, at("2026-12-01")), false);
      assert.equal(statusAt(meta, "2026-12-01"), "stale");
      assert.equal(statusAt(meta, "2027-06-01"), "current");
    },
  ],
  [
    "an unreadable effective date fails closed as stale",
    () => {
      const meta = published("not-a-date");
      assert.equal(rateCardStaleFrom(meta), null);
      assert.equal(publishedRateCardIsCurrent(meta, at("2026-06-01")), false);
      const fresh = rateCardFreshness(meta, at("2026-06-01"));
      assert.equal(fresh.status, "stale");
      assert.equal(fresh.daysUntilStale, null);
    },
  ],
  [
    "predicate and reporting status agree across a daily sweep of two years",
    () => {
      for (const meta of [published("2027-01-01"), indicative("2026-12-01")]) {
        const publishedCard = meta.sourceUrl !== null;
        for (let day = 0; day < 730; day += 7) {
          const now = new Date(Date.UTC(2026, 0, 1) + day * 86_400_000);
          const { status } = rateCardFreshness(meta, now);
          const current = publishedCard
            ? publishedRateCardIsCurrent(meta, now)
            : indicativeDatasetIsCurrent(meta, now);
          assert.equal(
            status === "stale",
            !current || (publishedCard ? false : now < at(meta.effectiveFrom)),
            `${meta.effectiveFrom} at ${now.toISOString().slice(0, 10)}: status ${status}, predicate ${current}`,
          );
        }
      }
    },
  ],
  [
    "a stale row surfaces as a blank ops-audit draft, never with figures",
    () => {
      const now = at("2028-01-15");
      const meta = published("2027-01-01");
      const { status, staleFrom, daysUntilStale } = rateCardFreshness(meta, now);
      const report = buildOpsReport({
        now,
        rates: [
          {
            group: "Example",
            label: "Example Plan",
            kind: "published",
            status,
            staleFrom: staleFrom.toISOString().slice(0, 10),
            daysUntilStale,
            sourceUrl: meta.sourceUrl,
            effectiveFrom: meta.effectiveFrom,
            rateCardVersion: meta.rateCardVersion,
          },
        ],
        turns: [],
        events: [],
      });
      assert.equal(report.rates.stale, 1);
      assert.equal(report.rates.drafts.length, 1);
      const draft = report.rates.drafts[0];
      assert.equal(draft.status, "stale");
      assert.ok(
        draft.checklist.every((line) => line.startsWith("TODO")),
        `draft checklist must stay blank TODOs: ${JSON.stringify(draft.checklist)}`,
      );
    },
  ],
];

describe("freshness boundaries", () => {
  for (const [name, fn] of CASES) {
    it(name, fn);
  }
});
