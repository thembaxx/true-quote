import { it, expect } from "vitest";
import { compareDecision, reportLines, decisionPDF } from "@/lib/decision-report";
import { presentation } from "@/lib/presentation";
import { keepMoneyTogether } from "@/lib/keep-money";
import type { InlineOffer } from "@/lib/inline-result";
const first = {
  productId: "one",
  category: "medical",
  provider: "First",
  name: "Sample",
  finePrintCatch: "Check restrictions",
  monthlyZar: 100.1,
  attributes: { gpCopayZar: 0 },
} satisfies InlineOffer;
const second = {
  ...first,
  productId: "two",
  provider: "Second",
  monthlyZar: 100.11,
  attributes: { gpCopayZar: 25 },
};
const source = { publisher: "Sample", date: "1 Jan 2026", published: true, current: true };
it("retains zero and quantises comparable differences in cents", () => {
  expect(compareDecision([first, second], "monthlyZar")?.difference).toMatch(/0.01/);
  expect(compareDecision([first, second], "gpCopayZar")?.values).toEqual([0, 25]);
  expect(compareDecision([first, { ...second, attributes: {} }], "gpCopayZar")).toBeNull();
  expect(compareDecision([first, { ...second, monthlyZar: NaN }], "catch")).toBeNull();
  expect(compareDecision([first, first], "monthlyZar")).toBeNull();
  expect(compareDecision([first, { ...second, category: "credit" }], "monthlyZar")).toBeNull();
});
it("refuses stale or missing dates and keeps non-report properties out of the PDF projection", async () => {
  const pair = [
    { ...first, notes: "private journal", guest: "invite-token", baseline: "imported" },
    second,
  ];
  for (const bad of [
    null,
    { ...source, date: "" },
    { ...source, publisher: "" },
    { ...source, current: false },
  ])
    expect(reportLines(pair, "monthlyZar", [source, bad], [])).toBeNull();
  const lines = reportLines(pair, "monthlyZar", [source, source], [])!;
  expect(lines.join(" ")).not.toMatch(/private journal|invite-token|imported/);
  expect(lines.join(" ")).toContain("1 Jan 2026");
  expect(lines.findIndex((s) => s.includes(first.finePrintCatch))).toBeLessThan(
    lines.findIndex((s) => s.includes("a month")),
  );
  const doc = await decisionPDF(lines);
  expect(doc.output("arraybuffer").byteLength).toBeGreaterThan(500);
  expect(doc.getNumberOfPages()).toBe(1);
});
it("keeps a charge and hospital question together and preserves grouped rand", () => {
  const reply = {
    turn: "earlier",
    productId: "one",
    provider: "First",
    name: "Sample",
    field: "Service fee",
    fieldKey: "monthlyServiceFeeZar",
  };
  expect(presentation("Why this fee, and is my hospital covered?", "later", reply)).toMatchObject({
    kind: "charge",
    turn: "earlier",
    network: true,
    field: "monthlyServiceFeeZar",
  });
  expect(presentation("Can GP visits change the ranking?", "source")?.kind).toBe("gp");
  expect(keepMoneyTogether("Extra R13 230")).toBe("Extra R13\u00a0230");
});
