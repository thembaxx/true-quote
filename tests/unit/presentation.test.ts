import { it, expect } from "vitest";
import type { UIMessage } from "ai";
import fixture from "../fixtures/medical-transcript.json";
import { presentation } from "@/lib/presentation";
import { evidenceFor } from "@/lib/focused-evidence";
import { readRand, termOptions } from "@/lib/entry-values";
import { pageCandidates } from "@/lib/import-quote";

it("binds charge questions to their original turn and keeps repricing on the server", () => {
  const target = {
    turn: "one",
    provider: "A",
    name: "Plan",
    productId: "plan",
    field: "Excess",
    fieldKey: "excessZar",
  };
  expect(presentation("Why would I pay that?", "two", target)).toMatchObject({
    kind: "charge",
    turn: "one",
    field: "excessZar",
    product: "plan",
  });
  expect(presentation("What if I pay R100 more?", "two", target)).toBeNull();
  expect(presentation("How does it work and can I change my cover?", "two", target)).toBeNull();
  expect(presentation("Summarise this")).toBeNull();
  // A hospital membership question is never sent to pricing, even when a
  // provider reference is attached from a catch.
  expect(presentation("Is my hospital covered?", "two", target)).toMatchObject({
    kind: "network",
    turn: "one",
  });
});
it.each([
  ["Which is cheapest?", "lowest"],
  ["What changed?", "change"],
  ["Can I afford it?", "budget"],
  ["My hospital?", "network"],
  ["Summarise this", "brief"],
  ["What if we visit the GP more often?", "gp"],
  ["Which of these two?", "pair"],
])("routes %s", (q, kind) => expect(presentation(q, "turn")?.kind).toBe(kind));
it("checks the underlying medical tool before projecting a follow-up", () => {
  const turn = fixture.messages.at(-1) as UIMessage;
  expect(evidenceFor(turn)?.comparable).toBe(true);
  expect(
    evidenceFor({ ...turn, parts: turn.parts.filter((p) => !p.type.startsWith("tool-")) }),
  ).toBeNull();
});
it("preserves cents, source and page and rejects ambiguous amounts", () => {
  expect(readRand(" ZAR 12 345,60")).toBe(12345.6);
  for (const value of ["12 34", "R-500", "1.", "1e2", "", "about 5k"])
    expect(readRand(value)).toBeNull();
  expect(readRand("12,345")).toBe(12345);
  expect(pageCandidates("Monthly premium R1 000,50", 2, "Scan")[0]).toMatchObject({
    amount: "1000.50",
    page: 2,
    source: "Scan",
  });
  expect(termOptions("personal loan").max).toBe(72);
  expect(termOptions("bond").min).toBe(12);
});
