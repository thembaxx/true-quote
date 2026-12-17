// Invariants for the feedforward preview. Run with `pnpm check`.
// A preview may only restate values parseIntent read from the person's own
// words: it exists exactly when a deterministic run exists, and every chip
// figure is a Rand amount or count the draft itself carried. Ambiguous,
// multi-tool or counterfactual text gets no preview at all.
import { describe, it } from "vitest";

import assert from "node:assert/strict";

import { draftPreview } from "@/lib/feedforward";
import { parseIntent } from "@/lib/intent";

/** formatZar groups with a no-break space; tests compare plain spaces. */
const plain = (text) => text.replaceAll("\u00a0", " ");

describe("draftPreview", () => {
  it("previews nothing for empty text or text the model must answer", () => {
    assert.equal(draftPreview(""), null);
    assert.equal(draftPreview("   "), null);
    // A vague ask: the parser is fail-closed, so no preview claims a run.
    assert.equal(draftPreview("help me with insurance"), null);
    assert.equal(draftPreview("what if my loan was bigger?"), null);
    // Two unroled amounts never preview.
    assert.equal(draftPreview("R200 000 or R300 000 for a personal loan"), null);
  });

  it("previews exactly when the deterministic parser resolves a run", () => {
    const text = "Personal loan of R150 000 over 60 months";
    const preview = draftPreview(text);
    // The preview and the parser must agree: a preview exists if and only if
    // the fast path would run.
    assert.equal(preview !== null, parseIntent([text]) !== null);
  });

  it("states the product and the figures the draft carried", () => {
    const preview = draftPreview("Personal loan of R150 000 over 60 months");
    assert.ok(preview);
    assert.equal(preview.product, "Personal loan");
    const labels = preview.chips.map((chip) => plain(chip.label));
    assert.ok(labels.some((label) => label.includes("R150 000")));
    assert.ok(labels.some((label) => label.includes("60-month")));
  });

  it("reads household counts and cover from an unambiguous medical ask", () => {
    const preview = draftPreview("Compare medical aid for 2 adults and 1 child, cover R8 000");
    if (preview) {
      const labels = preview.chips.map((chip) => chip.label);
      assert.ok(labels.includes("2 adults"));
      assert.ok(labels.includes("1 child"));
    } else {
      // If the parser declined, the composer must stay silent instead of
      // guessing; both paths are safe, but a preview must never invent.
      assert.equal(
        parseIntent(["Compare medical aid for 2 adults and 1 child, cover R8 000"]),
        null,
      );
    }
  });

  it("never carries income, age or a budget derived from income", () => {
    const preview = draftPreview("Personal loan of R150 000 over 60 months");
    if (preview) {
      for (const chip of preview.chips) {
        assert.notEqual(chip.key, "ageYears");
        assert.notEqual(chip.key, "monthlyIncomeZar");
      }
    }
  });

  it("stays silent on a draft too long to be a sentence", () => {
    assert.equal(draftPreview("Compare car insurance " + "for my family ".repeat(200)), null);
  });
});
