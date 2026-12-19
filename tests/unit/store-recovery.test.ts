import { mkdtempSync, writeFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import { closeStore, store } from "@/lib/db";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "quotedesk-recovery-"));
  vi.stubEnv("DATA_DIR", dir);
  vi.useFakeTimers({ toFake: ["Date"] });
});
afterEach(() => {
  closeStore();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  rmSync(dir, { recursive: true, force: true });
});

it("reports a corrupt database without exposing its contents, then reopens a repaired store", async () => {
  const file = join(dir, "truequote.db");
  writeFileSync(file, "invalid SQLite header with private content".repeat(8));
  const failed = await GET();
  expect(failed.status).toBe(503);
  const body = await failed.text();
  expect(body).not.toContain("private content");
  expect(body).not.toContain(dir);
  expect(JSON.parse(body).database).toBe("unavailable");
  // Windows refuses this rename if a failed initialisation leaked an open handle.
  renameSync(file, join(dir, "quarantined.db"));
  vi.advanceTimersByTime(5001);
  expect((await GET()).status).toBe(200);
});

it("detects a read-only connection and recovers without restarting the server", async () => {
  const db = store();
  db.exec("PRAGMA query_only = ON");
  expect((await GET()).status).toBe(503);
  db.exec("PRAGMA query_only = OFF");
  vi.advanceTimersByTime(5001);
  expect((await GET()).status).toBe(200);
  expect(db.isTransaction).toBe(false);
});
