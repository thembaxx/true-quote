// The health route's contract: deploy shape plus a probed database, never
// figures. Run with `pnpm test`.

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

const { GET } = await import("@/app/api/health/route");

let savedEnv: NodeJS.ProcessEnv;

beforeAll(() => {
  savedEnv = { ...process.env };
  process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-health-"));
  delete process.env.VERCEL;
});

afterEach(() => {
  process.env.DATA_DIR = savedEnv.DATA_DIR;
  process.env.VERCEL = savedEnv.VERCEL;
  process.env.GOOGLE_GENERATIVE_AI_API_KEY = savedEnv.GOOGLE_GENERATIVE_AI_API_KEY;
  process.env.FLOVIA_API_KEY = savedEnv.FLOVIA_API_KEY;
  process.env.GP_HANDOFF_SECRET = savedEnv.GP_HANDOFF_SECRET;
  if (savedEnv.GP_HANDOFF_SECRET === undefined) delete process.env.GP_HANDOFF_SECRET;
  vi.useRealTimers();
});

describe("GET /api/health", () => {
  it("answers 200 with database ok when the store is configured and writable", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body.ok).toBe(true);
    expect(body.store).toBe("configured");
    expect(body.database).toBe("ok");
    expect(typeof body.modelKeyConfigured).toBe("boolean");
  });

  it("reports 503 in the serverless temp-fallback shape even when the temp DB opens", async () => {
    delete process.env.DATA_DIR;
    process.env.VERCEL = "1";
    const response = await GET();
    expect(response.status).toBe(503);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body.ok).toBe(false);
    expect(body.store).toBe("temp-fallback");
  });

  it("names no directory and no key material", async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key-value";
    process.env.FLOVIA_API_KEY = "flv_testkeyvalue";
    const response = await GET();
    const text = await response.text();
    expect(text).not.toContain("test-key-value");
    expect(text).not.toContain("flv_testkeyvalue");
    expect(text).not.toContain("truequote.db");
    const body = JSON.parse(text) as Record<string, unknown>;
    expect(body.modelKeyConfigured).toBe(true);
    expect(body.floviaFallbackConfigured).toBe(true);
  });

  it("reports whether the annual handoff secret is configured without leaking it", async () => {
    delete process.env.GP_HANDOFF_SECRET;
    let response = await GET();
    let body = (await response.json()) as Record<string, unknown>;
    expect(body.gpHandoffSecretConfigured).toBe(false);

    process.env.GP_HANDOFF_SECRET = "handoff-secret-value";
    response = await GET();
    const text = await response.text();
    expect(text).not.toContain("handoff-secret-value");
    body = JSON.parse(text) as Record<string, unknown>;
    expect(body.gpHandoffSecretConfigured).toBe(true);
  });

  it("checks every live rate-card category, not only medical, for rateCardsFresh", async () => {
    vi.useFakeTimers();
    // All tables are inside their windows at the pinned review date.
    vi.setSystemTime(new Date("2026-12-17T00:00:00Z"));
    let response = await GET();
    let body = (await response.json()) as Record<string, unknown>;
    expect(body.rateCardsFresh).toBe(true);

    // 2027-04-01: the 2027 medical cards are still current, but the
    // insurance/credit rows reviewed on 2026-12-28 have passed their 90-day
    // review deadline. Medical alone would still look fresh.
    vi.setSystemTime(new Date("2027-04-01T00:00:00Z"));
    response = await GET();
    body = (await response.json()) as Record<string, unknown>;
    expect(body.rateCardsFresh).toBe(false);
  });
});
