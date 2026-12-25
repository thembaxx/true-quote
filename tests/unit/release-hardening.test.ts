import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import manifest from "@/app/manifest";
import { proxy } from "@/proxy";
import { GET as getLive } from "@/app/api/health/live/route";
import { logServerEvent, safeErrorName } from "@/lib/log";

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

const { GET: getHealth } = await import("@/app/api/health/route");

let savedEnv: NodeJS.ProcessEnv;

beforeAll(() => {
  savedEnv = { ...process.env };
  process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-release-"));
  delete process.env.VERCEL;
});

afterEach(() => {
  process.env.DATA_DIR = savedEnv.DATA_DIR;
  process.env.VERCEL = savedEnv.VERCEL;
  vi.restoreAllMocks();
});

describe("release hardening", () => {
  it("serves a DB-free liveness probe with no-store caching", async () => {
    const res = await getLive();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({ ok: true, status: "alive" });
  });

  it("reports rateCardsFresh and no-store on GET /api/health", async () => {
    const res = await getHealth();
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = (await res.json()) as Record<string, unknown>;
    expect(typeof body.rateCardsFresh).toBe("boolean");
  });

  it("enforces frame-ancestors 'none', X-Frame-Options DENY, and drops Google from img-src", () => {
    const req = new NextRequest("http://localhost:3000/");
    const res = proxy(req);
    const csp = res.headers.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("google.com");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
  });

  it("includes maskable PWA icons alongside any icons at 192 and 512", () => {
    const icons = manifest().icons ?? [];
    expect(icons.some((i) => i.sizes === "192x192" && i.purpose === "maskable")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable")).toBe(true);
  });

  it("logs compact structured JSON without raw error messages", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secretErr = new TypeError("sensitive user income R50000");
    logServerEvent({
      level: "error",
      route: "/api/test",
      code: "test_failure",
      errorName: safeErrorName(secretErr),
      durationMs: 42.6,
    });
    expect(spy).toHaveBeenCalledTimes(1);
    const line = String(spy.mock.calls[0][0]);
    expect(line).not.toContain("R50000");
    expect(JSON.parse(line)).toEqual({
      level: "error",
      route: "/api/test",
      code: "test_failure",
      errorName: "TypeError",
      durationMs: 43,
    });
  });
});
