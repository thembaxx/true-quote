import { describe, expect, it } from "vitest";
import { ENTRY_SUGGESTIONS } from "@/lib/entry-data";
import { gateCardFor } from "@/lib/gate-card";
import { missingRequiredDetails, toolsForText } from "@/lib/requirements";

describe("entry suggestions", () => {
  it("sends intent only, without figures or assumed household details", () => {
    expect(ENTRY_SUGGESTIONS.map((entry) => entry.prompt)).toEqual([
      "Compare medical aid for my household",
      "Compare car cover",
      "Compare a personal loan",
      "Compare credit cards",
    ]);
    for (const entry of ENTRY_SUGGESTIONS) {
      expect(entry.prompt).not.toMatch(
        /\d|R\s?\d|Gauteng|adults?|children|months?|limit|worth|over\s+\d/i,
      );
    }
  });

  it("turns each intent into a gate intake card with no figures", () => {
    expect(ENTRY_SUGGESTIONS).toHaveLength(4);
    for (const entry of ENTRY_SUGGESTIONS) {
      expect(missingRequiredDetails(entry.prompt).length).toBeGreaterThan(0);
    }
    for (const entry of ENTRY_SUGGESTIONS) {
      const missing = missingRequiredDetails(entry.prompt);
      const tools = toolsForText(entry.prompt);
      expect(tools.length).toBeGreaterThan(0);
      const card = gateCardFor({
        missing,
        unpriceable: false,
        beyondRange: false,
        network: false,
        tools,
      });
      expect(card?.kind).toBe("intake");
      if (card?.kind === "intake") {
        expect(card.fields.length).toBeGreaterThan(0);
        expect(JSON.stringify(card)).not.toMatch(/R\s?\d|\d,\d{3}/);
      }
    }
  });
});
