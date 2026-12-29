// Breach lookup: the fallback chain, XposedOrNot's 200-means-not-found quirk,
// and the promise that only a 5-character prefix of a password hash is sent.
// Run with `pnpm test`.
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  checkEmailBreaches,
  checkPasswordExposure,
  hashPrefix,
  hashSuffix,
  normalizeEmailInput,
  parseRange,
  passwordHash,
} from "@/lib/breach-check";

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** Routes by URL so a test can answer the primary and the fallback differently. */
function routes(map: Array<[RegExp, Response | (() => Response)]>): typeof fetch {
  return vi.fn(async (url: string | URL | Request) => {
    const href = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
    for (const [pattern, answer] of map) {
      if (pattern.test(href)) {
        return typeof answer === "function" ? answer() : answer.clone();
      }
    }
    throw new Error(`unexpected fetch: ${href}`);
  }) as unknown as typeof fetch;
}

describe("email input", () => {
  it("normalises case and surrounding space", () => {
    expect(normalizeEmailInput("  Person@Example.CO.ZA ")).toBe("person@example.co.za");
  });

  it("rejects shapes a provider should not be asked about", () => {
    for (const bad of ["", "   ", "not-an-email", "a@b", "two@@at.com", "sp ace@example.com"]) {
      expect(normalizeEmailInput(bad)).toBeNull();
    }
  });
});

describe("XposedOrNot", () => {
  it("reads breach names and metadata from ?details=true", async () => {
    const fetchImpl = routes([
      [
        /api\.xposedornot\.com\/v1\/check-email/,
        jsonResponse({
          email: "person@example.com",
          status: "success",
          breaches: [["LinkedIn", "Canva"]],
          breach_details: [
            {
              name: "LinkedIn",
              records_exposed: 164_611_595,
              breach_date: "2021",
              exposed_data: ["Email addresses", "Passwords"],
              security: { password_risk: "easytocrack" },
            },
          ],
        }),
      ],
    ]);
    const report = await checkEmailBreaches("person@example.com", { fetchImpl });
    expect(report.attempted).toEqual(["xposedornot"]);
    expect(report.lookup.status).toBe("breached");
    if (report.lookup.status !== "breached") throw new Error("expected a breach");
    expect(report.lookup.source).toBe("xposedornot");
    expect(report.lookup.namesOnly).toBe(false);
    expect(report.lookup.breaches[0]).toEqual({
      name: "LinkedIn",
      date: "2021",
      recordsExposed: 164_611_595,
      exposedData: ["Email addresses", "Passwords"],
      passwordRisk: "easytocrack",
    });
  });

  it("treats the 200 Error body as not-found rather than a failure", async () => {
    const fetchImpl = routes([
      [/api\.xposedornot\.com\/v1\/check-email/, jsonResponse({ Error: "Not found", email: null })],
    ]);
    const report = await checkEmailBreaches("nobody@example.com", { fetchImpl });
    expect(report.lookup).toEqual({ status: "clean", source: "xposedornot" });
    // A clean answer is an answer: the fallback is not asked.
    expect(report.attempted).toEqual(["xposedornot"]);
  });

  it("falls back to LeakCheck when the primary is rate limited", async () => {
    const fetchImpl = routes([
      [/api\.xposedornot\.com/, new Response("slow down", { status: 429 })],
      [
        /leakcheck\.io\/api\/public/,
        jsonResponse({
          success: true,
          found: 2,
          fields: ["password", "email"],
          sources: [
            { name: "doordash.com", date: "2026-10" },
            { name: "canva.com", date: "2019-05" },
          ],
        }),
      ],
    ]);
    const report = await checkEmailBreaches("person@example.com", { fetchImpl });
    expect(report.attempted).toEqual(["xposedornot", "leakcheck"]);
    if (report.lookup.status !== "breached") throw new Error("expected a breach");
    expect(report.lookup.source).toBe("leakcheck");
    expect(report.lookup.breaches).toEqual([
      { name: "Doordash.com", date: "2026-10", exposedData: ["password", "email"] },
      { name: "Canva.com", date: "2019-05", exposedData: ["password", "email"] },
    ]);
  });

  it("falls back on a network failure, not only on a 429", async () => {
    let call = 0;
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      const href = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
      call += 1;
      if (href.includes("xposedornot")) throw new Error("socket hang up");
      return jsonResponse({ success: true, found: 0, sources: [], fields: [] });
    }) as unknown as typeof fetch;
    const report = await checkEmailBreaches("person@example.com", { fetchImpl });
    expect(call).toBe(2);
    expect(report.lookup).toEqual({ status: "clean", source: "leakcheck" });
  });

  it("reports unavailable, never clean, when both providers fail", async () => {
    const fetchImpl = routes([
      [/api\.xposedornot\.com/, new Response("", { status: 503 })],
      [/leakcheck\.io/, new Response("", { status: 500 })],
    ]);
    const report = await checkEmailBreaches("person@example.com", { fetchImpl });
    expect(report.lookup.status).toBe("unavailable");
  });

  it("refuses a malformed address without calling either provider", async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const report = await checkEmailBreaches("not-an-email", { fetchImpl });
    expect(report.attempted).toEqual([]);
    expect(report.lookup.status).toBe("unavailable");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("password check", () => {
  /** A real SHA-1 so the prefix/suffix split is exercised end to end. */
  const HASH_OF_TEST = "A94A8FE5CCB19BA61C4C0873D391E987982FBBD3";

  it("hashes locally and slides the prefix and suffix apart", async () => {
    const hash = await passwordHash("test");
    expect(hash).toBe(HASH_OF_TEST);
    if (!hash) throw new Error("expected a hash from WebCrypto");
    expect(hashPrefix(hash)).toBe("A94A8");
    expect(hashSuffix(hash)).toHaveLength(35);
    expect(hashPrefix(hash) + hashSuffix(hash)).toBe(hash);
  });

  it("sends only the 5-character prefix, never the full hash", async () => {
    let requested = "";
    const fetchImpl = vi.fn(async (url: string | URL | Request) => {
      requested = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
      return new Response("", { status: 200, headers: { "content-type": "text/plain" } });
    }) as unknown as typeof fetch;
    await checkPasswordExposure(HASH_OF_TEST, { fetchImpl });
    expect(requested).toBe("https://api.pwnedpasswords.com/range/A94A8");
    expect(requested).not.toContain(HASH_OF_TEST);
  });

  it("matches the suffix locally and reports the breach count", async () => {
    const suffix = hashSuffix(HASH_OF_TEST);
    const rangeBody = ["0000000000000000000000000000000001:9", `${suffix}:42`].join("\r\n");
    const fetchImpl = vi.fn(
      async () => new Response(rangeBody, { status: 200 }),
    ) as unknown as typeof fetch;
    expect(await checkPasswordExposure(HASH_OF_TEST, { fetchImpl })).toEqual({
      status: "exposed",
      count: 42,
    });
  });

  it("reports safe when the suffix is absent from the range", async () => {
    const fetchImpl = vi.fn(
      async () => new Response("0000000000000000000000000000000001:9", { status: 200 }),
    ) as unknown as typeof fetch;
    expect(await checkPasswordExposure(HASH_OF_TEST, { fetchImpl })).toEqual({ status: "safe" });
  });

  it("ignores malformed range lines instead of throwing", () => {
    const map = parseRange("garbage\r\nABCDEF:notanumber\r\n" + "A".repeat(35) + ":7\r\n\r\n");
    expect(map.size).toBe(1);
    expect(map.get("A".repeat(35))).toBe(7);
  });

  it("does not call upstream when the service is down", async () => {
    const fetchImpl = vi.fn(
      async () => new Response("", { status: 503 }),
    ) as unknown as typeof fetch;
    const result = await checkPasswordExposure(HASH_OF_TEST, { fetchImpl });
    expect(result.status).toBe("unavailable");
  });

  it("rejects a hash that is not a full SHA-1", async () => {
    const fetchImpl = vi.fn() as unknown as typeof fetch;
    const result = await checkPasswordExposure("A94A8", { fetchImpl });
    expect(result.status).toBe("unavailable");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
