// The /api/breach route contract: JSON-only POST, body validation, and the
// promise that a password check forwards a prefix and nothing more.
import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/breach/route";

afterEach(() => {
  vi.unstubAllGlobals();
});

function request(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/breach", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("POST /api/breach", () => {
  it("refuses a non-JSON content type", async () => {
    const response = await POST(
      new Request("http://localhost/api/breach", { method: "POST", body: "email=x" }),
    );
    expect(response.status).toBe(415);
  });

  it("refuses a body that is neither an email nor a hash", async () => {
    const response = await POST(request({ nothing: "useful" }));
    expect(response.status).toBe(400);
  });

  it("refuses a malformed address before any provider is called", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const response = await POST(request({ email: "not-an-email" }));
    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns a breach report with no-store caching", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          email: "person@example.com",
          status: "success",
          breaches: [["LinkedIn"]],
          breach_details: [{ name: "LinkedIn", records_exposed: 1000 }],
        }),
      ),
    );
    const response = await POST(request({ email: "person@example.com" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body.kind).toBe("email");
    expect(body.lookup.status).toBe("breached");
    expect(body.attempted).toEqual(["xposedornot"]);
  });

  it("checks a password hash by prefix and reports the count", async () => {
    const hash = "A94A8FE5CCB19BA61C4C0873D391E987982FBBD3";
    const suffix = hash.slice(5);
    let requested = "";
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL | Request) => {
        requested = typeof url === "string" ? url : url instanceof URL ? url.href : url.url;
        return new Response(`${suffix}:7`, { status: 200 });
      }),
    );
    const response = await POST(request({ passwordHash: hash }));
    expect(response.status).toBe(200);
    expect(requested).toBe("https://api.pwnedpasswords.com/range/A94A8");
    expect(await response.json()).toEqual({
      kind: "password",
      result: { status: "exposed", count: 7 },
    });
  });

  it("rate limits a burst from one connection", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("", { status: 404 })),
    );
    let limited: Response | null = null;
    for (let index = 0; index < 25; index += 1) {
      const response = await POST(
        request({ email: `burst${index}@example.com` }, { "x-forwarded-for": "203.0.113.7" }),
      );
      if (response.status === 429) {
        limited = response;
        break;
      }
    }
    expect(limited).not.toBeNull();
    expect(limited?.headers.get("retry-after")).toBeTruthy();
  });
});
