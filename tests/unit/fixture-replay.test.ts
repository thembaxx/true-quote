// The shared fixture replay: the same recorded turn read through the browser
// projection (answer-evidence) and the journal's grounding (runs.ts uses the
// same shared resolution). The two branches must agree on the eligible product,
// its monthly amount, category, provider, name and the completion state, so a
// changed view can never diverge from the recorded evidence.
import { describe, expect, it } from "vitest";
import { buildSpecFromParts } from "@json-render/react";
import type { UIMessage } from "ai";
import fixture from "../fixtures/medical-transcript.json";
import { readAnswerEvidence, resolveAnswerSpec } from "@/lib/answer-evidence";
import { readGrounding, verifySpec, type CheckPart } from "@/lib/verify/grounding";

const message = fixture.messages[1] as unknown as UIMessage;
const parts = message.parts as unknown as readonly CheckPart[];
const modelSpec = buildSpecFromParts(message.parts);

describe("shared fixture replay: browser and journal agree", () => {
  const evidence = readAnswerEvidence({ parts: message.parts, modelSpec });
  const grounding = readGrounding(parts);
  const journalSpec = resolveAnswerSpec(modelSpec, parts);
  const journalReport = journalSpec ? verifySpec(journalSpec, parts) : null;

  it("projects the eligible products with full identities", () => {
    expect(evidence.verified).toBe(true);
    expect(evidence.count).toBe(5);
    expect(evidence.best).not.toBeNull();
    for (const offer of evidence.offers) {
      expect(offer.category).toBe("medical");
      expect(offer.productId).toBeTruthy();
      expect(offer.provider).toBeTruthy();
      expect(offer.name).toBeTruthy();
      expect(offer.monthlyZar).toBeGreaterThan(0);
      expect(offer.finePrintCatch).toBeTruthy();
    }
  });

  it("agrees with the journal's rate rows on product identity and amount", () => {
    for (const offer of evidence.offers) {
      const row = grounding.rows.get(offer.productId);
      expect(row, offer.productId).toBeTruthy();
      expect(row!.provider).toBe(offer.provider);
      expect(row!.name).toBe(offer.name);
      expect(row!.category).toBe(offer.category);
      expect(row!.monthlyZar).toBe(offer.monthlyZar);
    }
  });

  it("reaches the same completion state on both branches", () => {
    expect(evidence.report?.ok).toBe(true);
    expect(journalReport?.ok).toBe(true);
    expect(journalReport?.figures).toBe(evidence.report?.figures);
    expect(journalReport?.traced).toBe(evidence.report?.traced);
  });
});
