import { describe, expect, it } from "vitest";
import {
  comparisonSharePath,
  comparisonSnapshotQuotes,
  decodeComparisonHash,
  decodeComparisonSnapshot,
  encodeComparisonSnapshot,
  sharedComparisonBasis,
} from "@/lib/comparison-share";
import type { SavedQuote } from "@/lib/saved-quotes";

const quotes: SavedQuote[] = [
  {
    productId: "bonitas-bonstart-plus",
    category: "medical",
    provider: "Bonitas",
    name: "BonStart Plus",
    monthlyZar: 5236,
    finePrintCatch: "Non-network hospital admission adds R13 230.",
    rateCardVersion: "Bonitas 2027 Contribution Increase Comparison",
    effectiveFrom: "2027-01-01",
    savedAt: 1,
    decisionId: "secret-decision",
    riskLabel: "private",
  },
];

describe("comparison snapshot sharing", () => {
  it("round-trips only the share-safe fields in the fragment token", () => {
    const token = encodeComparisonSnapshot(quotes);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    const decoded = decodeComparisonSnapshot(token);
    expect(decoded).toHaveLength(1);
    expect(decoded[0]).toMatchObject({
      productId: "bonitas-bonstart-plus",
      provider: "Bonitas",
      name: "BonStart Plus",
      monthlyZar: 5236,
      finePrintCatch: "Non-network hospital admission adds R13 230.",
    });
    expect(JSON.stringify(decoded)).not.toContain("secret-decision");
    expect(JSON.stringify(decoded)).not.toContain("private");
  });

  it("drops unknown categories and invalid rows before encoding", () => {
    const rows = comparisonSnapshotQuotes([
      quotes[0],
      { ...quotes[0], productId: "x", category: "other" as never },
      { ...quotes[0], productId: "y", monthlyZar: Number.NaN },
    ]);
    expect(rows).toHaveLength(1);
  });

  it("builds a stateless partner path with the role and optional chat id", () => {
    const path = comparisonSharePath(quotes, {
      chatId: "abc123",
      role: "read-only",
    });
    expect(path.startsWith("/partner?")).toBe(true);
    const [head, hash] = path.split("#");
    expect(head).toContain("id=abc123");
    expect(head).toContain("role=read-only");
    expect(decodeComparisonHash(hash ?? "")).toHaveLength(1);
    expect(decodeComparisonHash("compare=not valid")).toEqual([]);
    expect(comparisonSharePath([])).toBe("");
  });

  it("returns no rows for malformed tokens", () => {
    expect(decodeComparisonSnapshot("")).toEqual([]);
    expect(decodeComparisonSnapshot("!!!!")).toEqual([]);
    expect(decodeComparisonSnapshot("eyJ2IjoxfQ")).toEqual([]);
  });

  it("describes the basis for a shared quote", () => {
    const decoded = decodeComparisonSnapshot(encodeComparisonSnapshot(quotes))[0];
    expect(sharedComparisonBasis(decoded)).toContain(
      "Bonitas 2027 Contribution Increase Comparison",
    );
    expect(sharedComparisonBasis({ ...decoded, rateCardVersion: undefined })).toContain(
      "Shared snapshot",
    );
  });
});
