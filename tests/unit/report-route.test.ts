// The wrong-figure report route: only allowlisted ids and a reason code are
// stored, no free text or figure value can enter the log, malformed bodies
// are refused, and erasure reaches the report by chat or turn.
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-report-route-"));

const { POST } = await import("@/app/api/report/route");
const { readEvents } = await import("@/lib/event-store");
const { eraseChat } = await import("@/lib/erasure");

let ip = 0;
function post(body: unknown) {
  ip += 1;
  return POST(
    new Request("http://localhost/api/report", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": `203.0.113.${ip}` },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

describe("POST /api/report", () => {
  it("stores one allowlisted report event and strips extra fields", async () => {
    const response = await post({
      chatId: "chat-report-1",
      turnId: "turn-report-1",
      productId: "bonitas-bonstart-plus",
      field: "monthlyZar",
      reason: "amount",
      promptText: "PRIVATE PROMPT TEXT",
      value: 1234,
      note: "free text",
    });
    expect(response.status).toBe(200);
    const event = (await readEvents()).find((row) => row.name === "report_figure");
    expect(event).toBeDefined();
    expect(event).toMatchObject({
      name: "report_figure",
      chatId: "chat-report-1",
      turnId: "turn-report-1",
      productId: "bonitas-bonstart-plus",
      field: "monthlyZar",
      reason: "amount",
    });
    const raw = JSON.stringify(event);
    expect(raw).not.toContain("PRIVATE PROMPT TEXT");
    expect(raw).not.toContain("1234");
    expect(raw).not.toContain("free text");
  });

  it("rejects malformed bodies, unknown reasons and unsafe ids", async () => {
    expect((await post({})).status).toBe(400);
    expect((await post("not json")).status).toBe(400);
    expect(
      (
        await post({
          turnId: "turn-1",
          productId: "plan-a",
          reason: "make-up-a-reason",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await post({
          turnId: "../escape",
          productId: "plan-a",
          reason: "amount",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await post({
          turnId: "turn-1",
          productId: "plan a",
          reason: "amount",
        })
      ).status,
    ).toBe(400);
  });

  it("erasure reaches a report by the chat or turn it names", async () => {
    await post({
      chatId: "chat-report-erase",
      turnId: "turn-report-erase",
      productId: "plan-a",
      reason: "source",
    });
    expect((await readEvents()).some((e) => e.chatId === "chat-report-erase")).toBe(true);
    await eraseChat("chat-report-erase");
    expect((await readEvents()).some((e) => e.chatId === "chat-report-erase")).toBe(false);
  });
});
