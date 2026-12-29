// Only the column sorting and charge-table tests need several fixed excesses.
// These historical test IDs never enter the application's provider catalogue.
import { vi } from "vitest";
vi.mock("@/lib/data/insurance-plans", () => ({
  INSURANCE_PLANS: [
    ["outsurance-car", "OUTsurance", 2500],
    ["santam-car", "Santam", 2000],
    ["naked-car", "Naked", 3500],
  ].map(([id, provider, zar]) => ({
    id,
    provider,
    product: "car",
    plan: "Test policy",
    excess: { kind: "fixed", zar },
    sourceUrl: null,
    effectiveFrom: "2026-12-01",
    rateCardVersion: "Test fixture",
  })),
}));
