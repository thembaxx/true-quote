import { it, expect } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "qd-native-"));
const { createGenerateHandler } = await import("@/app/api/generate-ui/route");
const { POST: verify } = await import("@/app/api/generate-ui/verification/route");
const { POST: decide } = await import("@/app/api/decision/route");

let ownerCookie = "";
let ipCounter = 0;
function post(body: unknown, cookie: string | null = ownerCookie) {
  ipCounter += 1;
  return new Request("http://localhost/api/generate-ui", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": `198.51.100.${ipCounter}`,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}
function rememberOwnerCookie(response: Response) {
  const match = response.headers.get("set-cookie")?.match(/(?:^|,\s*)qd_owner=([^;]+)/);
  if (match && !ownerCookie) ownerCookie = `qd_owner=${match[1]}`;
}

it("checks both journal identifiers before returning a lockable native row", async () => {
  expect((await verify(post({ chatId: "../" }))).status).toBe(400);
  for (const [category, text] of Object.entries({
    medical: "Compare medical aid for 2 adults and 2 children aged 7 and 9",
    insurance: "Compare phone insurance for my phone worth R5 000",
    credit: "Compare personal loans of R80 000 over 36 months",
  })) {
    const pending: Promise<void>[] = [];
    const generate = createGenerateHandler(
      () => {
        throw new Error("Expected a deterministic comparison");
      },
      (task) => pending.push(task()),
    );
    const chatId = crypto.randomUUID();
    // Each category is a fresh browser claiming a fresh chat, so the first
    // live response installs the ownership cookie.
    ownerCookie = "";
    const result = await generate(
      post({ id: chatId, messages: [{ role: "user", parts: [{ type: "text", text }] }] }),
    );
    rememberOwnerCookie(result);
    const setCookie = result.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("qd_owner=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    const stream = await result.text();
    await Promise.all(pending);
    const turnId = stream.match(/"messageId":"([^"]+)"/)?.[1];
    expect(turnId, category).toBeTruthy();
    expect((await verify(post({ chatId: "other", turnId }))).status).toBe(404);
    const wrongCookie = `qd_owner=${"z".repeat(32)}`;
    // A caller without this browser's ownership cookie cannot read or lock
    // the chat's evidence; verification hides existence behind 404 and
    // proposals refuse with 403.
    expect((await verify(post({ chatId, turnId }, null))).status).toBe(404);
    expect((await verify(post({ chatId, turnId }, wrongCookie))).status).toBe(404);
    const response = await verify(post({ chatId, turnId }));
    expect(response.headers.get("cache-control")).toBe("no-store");
    const receipt = await response.json();
    expect(receipt.ok, category).toBe(true);
    const quote = receipt.rows[0];
    expect(quote.category).toBe(category);
    if (category === "medical") expect(quote.yearlyPremium).toBeCloseTo(quote.monthlyZar * 12);
    expect((await decide(post({ action: "propose", chatId, turnId, quote }, null))).status).toBe(
      403,
    );
    expect(
      (await decide(post({ action: "propose", chatId, turnId, quote }, wrongCookie))).status,
    ).toBe(403);
    const proposal = await decide(post({ action: "propose", chatId, turnId, quote }));
    expect(proposal.status).toBe(200);
    const decision = await proposal.json();
    const { decisionId, evidence } = decision;
    expect(evidence).toMatchObject({ turnId, ok: true });
    expect((await decide(post({ action: "confirm", decisionId, consent: false }))).status).toBe(
      409,
    );
    const blockedByOwner = await decide(
      post({ action: "confirm", decisionId, consent: true }, null),
    );
    expect(blockedByOwner.status).toBe(409);
    expect(await blockedByOwner.json()).toMatchObject({ code: "unknown_decision" });
    const blockedByWrongOwner = await decide(
      post({ action: "confirm", decisionId, consent: true }, wrongCookie),
    );
    expect(blockedByWrongOwner.status).toBe(409);
    expect(await blockedByWrongOwner.json()).toMatchObject({ code: "unknown_decision" });
    const confirmation = await decide(post({ action: "confirm", decisionId, consent: true }));
    expect(confirmation.status).toBe(200);
    if (process.env.QD_TEST_EXPORT) {
      const confirmed = await confirmation.json();
      expect(confirmed.reference).toBeTruthy();
      writeFileSync(
        join(process.env.QD_TEST_EXPORT, category + ".json"),
        JSON.stringify({ stream, receipt, chatId, prompt: text, decision, confirmed }),
      );
    }
  }
});
