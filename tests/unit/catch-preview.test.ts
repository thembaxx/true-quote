// The phone catch cuts at a sentence, never inside one. Run with `pnpm test`.
import { describe, it } from "vitest";
import assert from "node:assert/strict";

import { splitCatch } from "@/lib/catch-preview";

const BONITAS =
  "Non-network hospital admission adds R13 230 (network: R1 290 co-payment). Specialist (GP-referred): 2 per family to R2 590, then R285 per visit. Chronic medicine from DSP only or 30% co-payment. Network GP visits unlimited (authorisation after 10th) at R80 per visit.";

describe("splitCatch", () => {
  it("keeps whole sentences inside the budget and hands the rest back", () => {
    const { lead, rest } = splitCatch(BONITAS);
    assert.equal(
      lead,
      "Non-network hospital admission adds R13 230 (network: R1 290 co-payment). Specialist (GP-referred): 2 per family to R2 590, then R285 per visit.",
    );
    assert.equal(
      rest,
      "Chronic medicine from DSP only or 30% co-payment. Network GP visits unlimited (authorisation after 10th) at R80 per visit.",
    );
    assert.equal(`${lead} ${rest}`, BONITAS);
  });

  it("never cuts inside the first sentence, however long it is", () => {
    const long = `${"Excess applies to every admission ".repeat(8).trim()}. Second sentence here.`;
    const { lead, rest } = splitCatch(long);
    assert.equal(lead, `${"Excess applies to every admission ".repeat(8).trim()}.`);
    assert.equal(rest, "Second sentence here.");
  });

  it("returns everything as the lead when the catch is short", () => {
    assert.deepEqual(splitCatch("One fee. Two fees."), { lead: "One fee. Two fees.", rest: "" });
  });

  it("does not split decimals or amounts", () => {
    const { lead, rest } = splitCatch(`Co-payment is 3.5% of R1 290. ${"X".repeat(150)}.`);
    assert.equal(lead, "Co-payment is 3.5% of R1 290.");
    assert.equal(rest, `${"X".repeat(150)}.`);
  });
});
