import { it, expect } from "vitest";
import { csvReport, reminderStatus } from "@/lib/desk-export";
import { pageCandidates } from "@/lib/import-quote";
import { commonGround } from "@/lib/partner";
it("protects CSV cells and blocks outdated exports", () => {
  const row = {
    provider: "=fixture",
    name: '"quoted"',
    category: "medical" as const,
    productId: "a",
    finePrintCatch: " @test",
    monthlyZar: 123.4,
  };
  const s = { publisher: "Local", date: "2026", current: true, published: false };
  const pair = [row, { ...row, productId: "b" }];
  const csv = csvReport(pair, [s, s], []);
  expect(csv).toContain("'=fixture");
  expect(csv).toContain("' @test");
  expect(csv).toContain("123.40");
  expect(csvReport(pair, [s, null], [])).toBeNull();
  expect(reminderStatus("2028-01-01", new Date("2027-12-31T22:05:00Z"))).toBe("Review today");
  expect(reminderStatus("2028-02-31", new Date())).toBe("");
});
it("detects repeated amounts without duplicating the candidate", () => {
  const rows = pageCandidates("Excess R200\nExcess R200", 1, "File text");
  expect(rows).toHaveLength(1);
  expect(rows[0].occurrences).toBe(2);
});
it("distinguishes mutual interest from agreement on terms", () => {
  const offer = { provider: "Fixture", name: "Example", monthlyZar: 200, savedAt: 0 };
  const owner = { priority: "", pick: 0, reviewed: [0] };
  const partner = { ...owner, comments: ["Check"], pick: null, reactions: ["Interested"] };
  const view = { offers: [offer], owner, partner, expires: 0, revision: 0 };
  expect(commonGround(view)[0].checked).toBe(false);
  expect(commonGround({ ...view, partner: { ...partner, resolved: [0] } })[0].checked).toBe(true);
  expect(commonGround({ ...view, partner: { ...partner, reactions: ["Concerned"] } })).toHaveLength(
    0,
  );
});
