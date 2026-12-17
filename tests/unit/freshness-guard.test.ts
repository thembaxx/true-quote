// Runtime freshness circuit-breaker: any stale row pauses its category, the
// stale card copy carries no digits, and the guard is pure over its dates.
import { describe, expect, it } from "vitest";
import { staleCategories, liveDatasets } from "@/lib/freshness-guard";
import { gateCardFor } from "@/lib/gate-card";

const published = (effectiveFrom: string) => ({
  effectiveFrom,
  rateCardVersion: "2027",
  sourceUrl: "https://example.test/rate-card.pdf",
});
const indicative = (effectiveFrom: string) => ({
  effectiveFrom,
  rateCardVersion: "Indicative dataset, revalidated Dec 2026",
  sourceUrl: null,
});

describe("runtime freshness guard", () => {
  const datasets = {
    medical: [published("2027-01-01")],
    insurance: [indicative("2026-12-01")],
    credit: [indicative("2026-12-01")],
  };

  it("allows every category while its rows are inside the freshness rule", () => {
    expect([...staleCategories(datasets, new Date("2026-12-17T00:00:00Z"))]).toEqual([]);
  });

  it("pauses only the category whose published year has turned", () => {
    expect([...staleCategories(datasets, new Date("2028-01-01T00:00:00Z"))]).toContain("medical");
    expect([...staleCategories(datasets, new Date("2028-01-01T00:00:00Z"))]).not.toContain(
      "credit",
    );
  });

  it("pauses an indicative category once its review window has passed", () => {
    const stale = staleCategories(datasets, new Date("2029-01-02T00:00:00Z"));
    expect(stale.has("insurance")).toBe(true);
    expect(stale.has("credit")).toBe(true);
  });

  it("treats one stale row in a category as a category pause", () => {
    // Freshness dates are judged in UTC; a local-midnight ISO string would
    // shift by the host offset, so build the previous year's card in UTC.
    const mixed = {
      ...datasets,
      medical: [published("2027-01-01"), published("2025-12-01")],
    };
    expect(staleCategories(mixed, new Date("2026-12-17T00:00:00Z")).has("medical")).toBe(true);
  });

  it("the live tables are current at their pinned review date", () => {
    expect([...staleCategories(liveDatasets(), new Date("2026-12-17T00:00:00Z"))]).toEqual([]);
  });
});

describe("stale gate card copy", () => {
  const card = gateCardFor({
    missing: [],
    unpriceable: false,
    beyondRange: false,
    network: false,
    tools: ["searchMedicalPlans"],
    staleLabel: "Medical aid",
  });

  it("answers with an unavailable card that names the stale rate card", () => {
    expect(card?.kind).toBe("unavailable");
    if (card?.kind !== "unavailable") return;
    expect(card.title).toBe("Rate card out of date");
    expect(card.reason).toContain("Medical aid");
    expect(card.reason).toContain("review date");
  });

  it("puts the stale guard ahead of ordinary missing-detail asks", () => {
    const withMissing = gateCardFor({
      missing: ["childAges"],
      unpriceable: false,
      beyondRange: false,
      network: false,
      tools: ["searchMedicalPlans"],
      staleLabel: "Medical aid",
    });
    expect(withMissing?.kind).toBe("unavailable");
  });

  it("keeps the stale copy digit-free so the refusal turn still verifies", () => {
    if (card?.kind !== "unavailable") return;
    const copy = [card.title, card.reason, card.canStill, card.nextStep].join(" ");
    expect(copy).not.toMatch(/\d/);
  });
});
