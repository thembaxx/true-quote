// Model spend guardrail: counts provider-backed turns against a daily and a
// monthly UTC cap, blocks further model turns when either is reached, and
// leaves gate and deterministic turns untouched (they never reserve).
import { describe, expect, it, beforeEach } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-spend-"));
process.env.DATA_DIR = DATA_DIR;
delete process.env.MODEL_TURNS_PER_DAY;
delete process.env.MODEL_TURNS_PER_MONTH;

const { parseSpendLimits, spendKeys, readSpend, tryReserveModelTurn, resetSpendGuardForTests } =
  await import("@/lib/spend-guard");

let seq = 0;
// Each test gets its own UTC day/month so the shared store never carries a
// previous case's counters. 2027-03-01 plus seq months.
function freshNow(): Date {
  return new Date(Date.UTC(2027, 2 + seq++, 10, 12));
}

beforeEach(() => {
  resetSpendGuardForTests();
});

describe("spend guard", () => {
  it("parses limits from env and treats zero or missing as disabled", () => {
    expect(parseSpendLimits({} as NodeJS.ProcessEnv)).toEqual({ perDay: 0, perMonth: 0 });
    expect(
      parseSpendLimits({
        MODEL_TURNS_PER_DAY: "25",
        MODEL_TURNS_PER_MONTH: "500",
      } as unknown as NodeJS.ProcessEnv),
    ).toEqual({ perDay: 25, perMonth: 500 });
    expect(
      parseSpendLimits({
        MODEL_TURNS_PER_DAY: "0",
        MODEL_TURNS_PER_MONTH: "nope",
      } as unknown as NodeJS.ProcessEnv),
    ).toEqual({ perDay: 0, perMonth: 0 });
  });

  it("uses UTC keys so the window is the same in every region", () => {
    expect(spendKeys(new Date("2026-12-31T23:59:59Z"))).toEqual({
      day: "2026-12-31",
      month: "2026-12",
    });
  });

  it("allows turns until the daily cap is reached, then blocks", () => {
    const limits = { perDay: 2, perMonth: 0 };
    const now = freshNow();
    expect(tryReserveModelTurn(limits, now)).toBe(true);
    expect(tryReserveModelTurn(limits, now)).toBe(true);
    expect(readSpend(limits, now)).toMatchObject({
      dayUsed: 2,
      monthUsed: 2,
      blocked: true,
      window: "day",
    });
    expect(tryReserveModelTurn(limits, now)).toBe(false);
    // A new UTC day starts fresh while the month keeps counting.
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    expect(readSpend(limits, tomorrow)).toMatchObject({ dayUsed: 0, monthUsed: 2, blocked: false });
    expect(tryReserveModelTurn(limits, tomorrow)).toBe(true);
  });

  it("blocks on the monthly cap even when the day is fresh", () => {
    // Keep the month cap larger than the day cap so this test isolates the
    // monthly window: three days of two turns each reaches the month cap six
    // turns before the day cap (2) can ever fire.
    const limits = { perDay: 2, perMonth: 40 };
    const day1 = freshNow();
    expect(tryReserveModelTurn(limits, day1)).toBe(true);
    expect(tryReserveModelTurn(limits, day1)).toBe(true);
    const day2 = new Date(day1.getTime() + 24 * 60 * 60 * 1000);
    expect(readSpend(limits, day2)).toMatchObject({ dayUsed: 0, monthUsed: 2 });
    expect(tryReserveModelTurn(limits, day2)).toBe(true);
    expect(tryReserveModelTurn(limits, day2)).toBe(true);
    const spend = readSpend(limits, day2);
    expect(spend.blocked).toBe(true);
    expect(spend.window).toBe("day");
    // Monthly window: three single-turn days reach a month cap of 3 and
    // block a fourth day even though its own day counter is empty.
    const tight = { perDay: 50, perMonth: 3 };
    const m1 = new Date(Date.UTC(2028, 0, 10, 12));
    expect(tryReserveModelTurn(tight, m1)).toBe(true);
    expect(tryReserveModelTurn(tight, new Date(Date.UTC(2028, 0, 11, 12)))).toBe(true);
    expect(tryReserveModelTurn(tight, new Date(Date.UTC(2028, 0, 12, 12)))).toBe(true);
    const m4 = new Date(Date.UTC(2028, 0, 13, 12));
    expect(readSpend(tight, m4)).toMatchObject({ dayUsed: 0, monthUsed: 3, blocked: true });
    expect(tryReserveModelTurn(tight, m4)).toBe(false);
    // A new month resets both windows.
    const nextMonth = new Date(Date.UTC(2028, 1, 1, 12));
    expect(readSpend(tight, nextMonth).blocked).toBe(false);
    expect(tryReserveModelTurn(tight, nextMonth)).toBe(true);
  });

  it("does not block when both windows are disabled", () => {
    const now = freshNow();
    for (let i = 0; i < 5; i += 1)
      expect(tryReserveModelTurn({ perDay: 0, perMonth: 0 }, now)).toBe(true);
    expect(readSpend({ perDay: 0, perMonth: 0 }, now).blocked).toBe(false);
  });

  it("sees spend written by another process sharing the same SQLite store", () => {
    const limits = { perDay: 3, perMonth: 0 };
    const now = freshNow();
    const keys = spendKeys(now);
    // Another process sharing the database file occupies the last slot; a
    // cached in-memory counter in this process would miss it and overspend.
    const shared = new DatabaseSync(join(DATA_DIR, "truequote.db"));
    try {
      shared
        .prepare("INSERT OR REPLACE INTO model_spend (scope, used) VALUES (?, ?)")
        .run(`day:${keys.day}`, 2);
      expect(readSpend(limits, now)).toMatchObject({ dayUsed: 2, blocked: false });
      expect(tryReserveModelTurn(limits, now)).toBe(true);
      expect(tryReserveModelTurn(limits, now)).toBe(false);
      expect(readSpend(limits, now)).toMatchObject({ dayUsed: 3, blocked: true, window: "day" });
    } finally {
      shared.close();
    }
  });
});
