import { describe, expect, it } from "vitest";
import { cleanRandPaste, readRand, termOptions } from "@/lib/entry-values";

describe("readRand money shorthand and grouping", () => {
  it("keeps the plain forms working", () => {
    expect(readRand("5200")).toBe(5200);
    expect(readRand("R5 200")).toBe(5200);
    expect(readRand("ZAR 12 345,60")).toBe(12345.6);
    expect(readRand("5200.50")).toBe(5200.5);
    expect(readRand("R5,200")).toBe(5200);
    expect(readRand("5,200.50")).toBe(5200.5);
  });

  it("accepts k and m shorthand with optional currency and spaces", () => {
    expect(readRand("350k")).toBe(350_000);
    expect(readRand("R350k")).toBe(350_000);
    expect(readRand("1.2m")).toBe(1_200_000);
    expect(readRand("R1,2m")).toBe(1_200_000);
    expect(readRand("1,2 million")).toBe(1_200_000);
    expect(readRand("R1.2 million")).toBe(1_200_000);
    expect(readRand("2 thousand")).toBe(2_000);
    expect(readRand("100 million")).toBe(100_000_000);
  });

  it("accepts grouped figures and monthly unit suffixes", () => {
    expect(readRand("1,200,000")).toBe(1_200_000);
    expect(readRand("1,200,000.50")).toBe(1_200_000.5);
    expect(readRand("1 200 000")).toBe(1_200_000);
    expect(readRand("5 200 p/m")).toBe(5200);
    expect(readRand("R5200pm")).toBe(5200);
    expect(readRand("R5 200 per month")).toBe(5200);
    expect(readRand("5 200,50")).toBe(5200.5);
  });

  it("rejects ambiguous, partial and out-of-range values", () => {
    for (const value of [
      "",
      "   ",
      "about 5k",
      "R-500",
      "1.",
      "1e2",
      "12 34",
      "52,00,00",
      "1.200",
      "1,200,00",
      "1,200.5.6",
      "5 200 50",
      "100.5 million",
      "101 million",
      "500k pm extra",
    ]) {
      expect(readRand(value), value).toBeNull();
    }
  });

  it("cleans pasted input into a plain draft", () => {
    expect(cleanRandPaste("R 12,500.00")).toBe("12500");
    expect(cleanRandPaste("  R350k ")).toBe("350000");
    expect(cleanRandPaste("ZAR 1,200 p/m")).toBe("1200");
    expect(cleanRandPaste("R 12,")).toBe("12");
  });

  it("leaves term presets unchanged", () => {
    expect(termOptions("personal loan").max).toBe(72);
    expect(termOptions("bond").min).toBe(12);
  });
});
