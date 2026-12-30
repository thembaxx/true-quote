// @vitest-environment jsdom
import type { UIMessage } from "ai";
import { describe, expect, it } from "vitest";
import { composerScope } from "@/lib/composer-scope";
import { looksLikeQuoteText, parseQuoteText, quoteAmounts } from "@/lib/import-quote";
import { canImportInto, parseIntakeImport } from "@/lib/intake-import";
import { readRecentPicker, rememberRecentPicker, recentPickerKey } from "@/lib/picker-recents";
import { clearPromptHistory, PROMPT_HISTORY_LIMIT, readPromptHistory, rememberPrompt } from "@/lib/prompt-history";
import { spokenDateToIso } from "@/lib/spoken-date";
import { spokenNumberToDigits, spokenNumberToValue } from "@/lib/spoken-number";

class MemoryStorage {
  private data = new Map<string, string>();
  getItem(key: string) {
    return this.data.has(key) ? this.data.get(key)! : null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

describe("spoken numbers", () => {
  it("reads units, tens, scales, digits, decimals and fillers", () => {
    expect(spokenNumberToValue("four thousand five hundred")).toBe(4500);
    expect(spokenNumberToValue("about sixty five rand")).toBe(65);
    expect(spokenNumberToValue("four five zero zero")).toBe(4500);
    expect(spokenNumberToValue("twelve point five")).toBe(12.5);
    expect(spokenNumberToValue("R1.2 million")).toBe(1_200_000);
    expect(spokenNumberToValue("one point two million")).toBe(1_200_000);
    expect(spokenNumberToValue("350k")).toBe(350_000);
    expect(spokenNumberToDigits("two hundred and fifty thousand")).toBe("250000");
    expect(spokenNumberToValue("thirty five")).toBe(35);
    expect(spokenNumberToValue("nonsense words")).toBeNull();
    expect(spokenNumberToValue("")).toBeNull();
  });
});

describe("spoken birth dates", () => {
  it("reads one clear date and rejects partial or impossible ones", () => {
    expect(spokenDateToIso("12 May 1990")).toBe("1990-05-12");
    expect(spokenDateToIso("May the 12th, 1990")).toBe("1990-05-12");
    expect(spokenDateToIso("12th May 1990")).toBe("1990-05-12");
    expect(spokenDateToIso("12/05/1990")).toBe("1990-05-12");
    expect(spokenDateToIso("31 February 1990")).toBeNull();
    expect(spokenDateToIso("May 1990")).toBeNull();
    expect(spokenDateToIso("tomorrow")).toBeNull();
  });
});

describe("intake quote import parser", () => {
  it("reads labelled amounts only for the fields the card asks", () => {
    const text =
      "Your policy schedule. Sum insured R350 000. Monthly income R45 000. Excess R1 500.";
    expect(canImportInto(["sumInsured", "insuranceProduct"])).toBe(true);
    expect(canImportInto(["adults", "children"])).toBe(false);
    const result = parseIntakeImport(text, ["sumInsured", "insuranceProduct"]);
    expect(result.matches).toEqual([
      expect.objectContaining({ field: "sumInsured", value: 350000 }),
    ]);
    expect(result.ambiguous).toEqual([]);
  });

  it("reports a field as ambiguous instead of picking one of two figures", () => {
    const text = "Sum insured R350 000. Cover amount R400 000.";
    const result = parseIntakeImport(text, ["sumInsured", "insuranceProduct"]);
    expect(result.matches).toEqual([]);
    expect(result.ambiguous).toEqual(["sumInsured"]);
  });

  it("reads loan terms in months or years only when one term is clear", () => {
    expect(
      parseIntakeImport("Repay over 60 months.", ["loanAmount", "loanTerm"]).matches,
    ).toEqual([expect.objectContaining({ field: "loanTerm", value: 60 })]);
    expect(
      parseIntakeImport("Repay over 5 years.", ["loanAmount", "loanTerm"]).matches,
    ).toEqual([expect.objectContaining({ field: "loanTerm", value: 60 })]);
    expect(
      parseIntakeImport("Repay over 24 months or 36 months.", ["loanAmount", "loanTerm"]).matches,
    ).toEqual([]);
    expect(parseIntakeImport("Repay over 60 months.", ["loanAmount"]).matches).toEqual([]);
  });

  it("handles card balances, payments and limits by their labels", () => {
    const result = parseIntakeImport(
      "Card limit R25 000. Outstanding balance R12 500. Minimum payment R500.",
      ["cardLimit", "cardBalance", "cardPayment", "creditProduct"],
    );
    const byField = Object.fromEntries(result.matches.map((match) => [match.field, match.value]));
    expect(byField).toEqual({ cardLimit: 25000, cardBalance: 12500, cardPayment: 500 });
  });

  it("reads labels followed by a colon or separated by commas", () => {
    const result = parseIntakeImport(
      "Card limit: R25 000, balance: R12 500. Minimum payment: R500.",
      ["cardLimit", "cardBalance", "cardPayment", "creditProduct"],
    );
    const byField = Object.fromEntries(result.matches.map((match) => [match.field, match.value]));
    expect(byField).toEqual({ cardLimit: 25000, cardBalance: 12500, cardPayment: 500 });
  });

  it("never throws on empty or unusual text", () => {
    expect(parseIntakeImport("", ["sumInsured"])).toEqual({ matches: [], ambiguous: [] });
    expect(parseIntakeImport("R0 nonsense", ["sumInsured"])).toEqual({
      matches: [],
      ambiguous: [],
    });
  });
});

describe("pasted quote detection", () => {
  it("recognises labelled quote text and ignores ordinary questions", () => {
    expect(
      looksLikeQuoteText("Monthly premium R1 250 and excess R2 500. Policy starts in March."),
    ).toBe(true);
    expect(looksLikeQuoteText("Compare medical aid under R5 000 a month for two adults")).toBe(
      false,
    );
    expect(
      looksLikeQuoteText(
        "Your policy document says the monthly premium is R1 250 for this plan and cover starts on 1 March 2027.",
      ),
    ).toBe(true);
    expect(looksLikeQuoteText("short R100 R200")).toBe(false);
  });

  it("parses labelled amounts with a pasted-text source", () => {
    const rows = parseQuoteText("Excess R2 500. Monthly premium R1 250.");
    expect(rows.map((row) => [row.label, row.amount, row.source])).toEqual([
      ["excess", "2500", "Pasted text"],
      ["monthly premium", "1250", "Pasted text"],
    ]);
    expect(quoteAmounts("Monthly service fee R45 and initiation fee R1 207.50")).toEqual([
      { label: "monthly service fee", amount: "45" },
      { label: "initiation fee", amount: "1207.50" },
    ]);
    expect(parseQuoteText("   ")).toEqual([]);
  });
});

describe("prompt history", () => {
  it("keeps recent unique asks, newest first, capped and clearable", () => {
    const storage = new MemoryStorage();
    expect(readPromptHistory(storage as unknown as Storage)).toEqual([]);
    expect(rememberPrompt("  ", storage as unknown as Storage)).toEqual([]);
    for (let index = 0; index < PROMPT_HISTORY_LIMIT + 2; index += 1) {
      rememberPrompt(`ask ${index}`, storage as unknown as Storage);
    }
    const history = readPromptHistory(storage as unknown as Storage);
    expect(history).toHaveLength(PROMPT_HISTORY_LIMIT);
    expect(history[0]).toBe(`ask ${PROMPT_HISTORY_LIMIT + 1}`);
    rememberPrompt("ask 3", storage as unknown as Storage);
    expect(readPromptHistory(storage as unknown as Storage)[0]).toBe("ask 3");
    expect(readPromptHistory(storage as unknown as Storage)).toHaveLength(PROMPT_HISTORY_LIMIT);
    clearPromptHistory(storage as unknown as Storage);
    expect(readPromptHistory(storage as unknown as Storage)).toEqual([]);
  });

  it("ignores corrupt stored history and reports nothing", () => {
    const storage = new MemoryStorage();
    storage.setItem("truequote.composer.history", "{not json");
    expect(readPromptHistory(storage as unknown as Storage)).toEqual([]);
  });
});

describe("picker recents", () => {
  it("stores the last three unique valid values", () => {
    window.localStorage.clear();
    rememberRecentPicker("insuranceProduct", "car");
    rememberRecentPicker("insuranceProduct", "life");
    rememberRecentPicker("insuranceProduct", "phone");
    rememberRecentPicker("insuranceProduct", "car");
    expect(recentPickerKey("insuranceProduct")).toBe(
      "truequote.picker.recent.insuranceProduct",
    );
    expect(readRecentPicker("insuranceProduct", ["car", "life", "phone", "building"])).toEqual([
      "car",
      "phone",
      "life",
    ]);
    expect(readRecentPicker("insuranceProduct", ["life"])).toEqual(["life"]);
    window.localStorage.setItem(recentPickerKey("insuranceProduct"), "not-json");
    expect(readRecentPicker("insuranceProduct", ["car"])).toEqual([]);
    window.localStorage.clear();
  });
});

function userMessage(id: string, text: string): UIMessage {
  return { id, role: "user", parts: [{ type: "text", text }] } as UIMessage;
}

function assistantMessage(id: string, text: string): UIMessage {
  return { id, role: "assistant", parts: [{ type: "text", text }] } as UIMessage;
}

describe("composer scope", () => {
  it("takes the latest product named by the person and keeps it through generic follow-ups", () => {
    expect(composerScope()).toBeNull();
    const scope = composerScope([
      userMessage("u1", "Compare car cover for a 2022 hatchback"),
      assistantMessage("a1", "Here are options."),
      userMessage("u2", "What if I raise the excess?"),
    ]);
    expect(scope?.id).toBe("car-insurance");
    expect(scope?.label).toBe("Car insurance");

    const switched = composerScope([
      userMessage("u1", "Compare car cover"),
      assistantMessage("a1", "Here are options."),
      userMessage("u2", "Actually compare medical aid for my family"),
    ]);
    expect(switched?.id).toBe("medical-aid");
  });

  it("maps broad medical and credit asks to a category scope", () => {
    expect(composerScope([userMessage("u1", "I need medical aid")])?.label).toBe("Medical aid");
    expect(composerScope([userMessage("u1", "Compare personal loan options")])?.id).toBe(
      "personal-loan",
    );
    expect(composerScope([userMessage("u1", "hello there")])).toBeNull();
  });
});
