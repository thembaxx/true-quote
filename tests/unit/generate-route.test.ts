// The generate-ui route's request guards, before any model spend: the
// missing-key 503, body validation, and message-shape caps. Valid bodies
// would call the model, so these tests only exercise refusal paths.
// Run with `pnpm test`.

import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-generate-route-"));

const { POST } = await import("@/app/api/generate-ui/route");

let ipCounter = 0;
function post(body: unknown) {
  ipCounter += 1;
  return POST(
    new Request("http://localhost/api/generate-ui", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `192.0.2.${ipCounter}`,
      },
      body: JSON.stringify(body),
    }),
  );
}

afterEach(() => {
  delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  delete process.env.FLOVIA_API_KEY;
});

describe("POST /api/generate-ui guards", () => {
  it("answers 503 without a model key, whatever was sent", async () => {
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.FLOVIA_API_KEY;
    expect((await post({ id: "chat1", messages: [] })).status).toBe(503);
  });

  it("does not answer 503 when only a Flovia key is configured", async () => {
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    process.env.FLOVIA_API_KEY = "flv_testkey123";
    // 400 for the missing chat id proves the request passed the model-key gate.
    expect((await post({ messages: [] })).status).toBe(400);
  });

  it("rejects a missing or unsafe chat id with 400", async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    expect((await post({ messages: [] })).status).toBe(400);
    expect((await post({ id: "../escape", messages: [] })).status).toBe(400);
    expect((await post({ id: 42, messages: [] })).status).toBe(400);
  });

  it("rejects malformed message shapes with 400", async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    expect((await post({ id: "chat1", messages: [{ role: "user", parts: "nope" }] })).status).toBe(
      400,
    );
    expect((await post({ id: "chat1", messages: [{ role: "narrator", parts: [] }] })).status).toBe(
      400,
    );
    expect(
      (
        await post({
          id: "chat1",
          messages: Array.from({ length: 101 }, () => ({ role: "user", parts: [] })),
        })
      ).status,
    ).toBe(400);
  });

  it("rejects an oversized text part with 400", async () => {
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    const response = await post({
      id: "chat1",
      messages: [{ role: "user", parts: [{ type: "text", text: "x".repeat(21_000) }] }],
    });
    expect(response.status).toBe(400);
  });
});
