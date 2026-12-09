// The decision route over HTTP-shaped requests: malformed bodies, unsafe
// chat ids, unknown decisions, and the per-connection limiter. These paths
// sit above proposeDecision/confirmDecision, which the decision check
// exercises directly. Run with `pnpm test`.

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-decision-route-"));

const { POST } = await import("@/app/api/decision/route");

let ipCounter = 0;
function post(body: unknown, ip?: string) {
  ipCounter += 1;
  const from = ip ?? `203.0.113.${ipCounter}`;
  return POST(
    new Request("http://localhost/api/decision", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": from },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

const QUOTE = {
  productId: "medihelp-medmove",
  category: "medical",
  provider: "Medihelp",
  name: "MedMove",
  monthlyZar: 1848,
};

describe("POST /api/decision", () => {
  it("rejects a malformed body with 400", async () => {
    expect((await post({})).status).toBe(400);
    expect((await post("not json")).status).toBe(400);
    expect((await post({ action: "propose" })).status).toBe(400);
  });

  it("rejects a propose with an unsafe chat id", async () => {
    const response = await post({ action: "propose", chatId: "../escape", quote: QUOTE });
    expect(response.status).toBe(400);
  });

  it("blocks a confirm for an unknown decision with 409", async () => {
    const response = await post({
      action: "confirm",
      decisionId: "decision-does-not-exist",
      consent: true,
    });
    expect(response.status).toBe(409);
    const body = (await response.json()) as { code?: unknown };
    expect(body.code).toBe("unknown_decision");
  });

  it("rate-limits a single connection with 429 and Retry-After", async () => {
    const ip = "198.51.100.77";
    let last: Response | null = null;
    for (let attempt = 0; attempt < 25; attempt += 1) {
      last = await post({}, ip);
    }
    expect(last?.status).toBe(429);
    expect(Number(last?.headers.get("retry-after"))).toBeGreaterThan(0);
  });
});
