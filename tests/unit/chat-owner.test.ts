import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-chat-owner-"));
process.env.DATA_DIR = DATA_DIR;

const { claimChatOwner, ownerCookieHeader, ownerMatches, ownerTokenFrom } =
  await import("@/lib/chat-owner");
const { closeStore } = await import("@/lib/db");
const { createGenerateHandler } = await import("@/app/api/generate-ui/route");
const { GET: resume } = await import("@/app/api/generate-ui/resume/route");
const { openRunJournal } = await import("@/lib/runs");

afterEach(() => {
  vi.unstubAllEnvs();
});

afterAll(() => {
  closeStore();
});

function token(n: number): string {
  return String(n).repeat(24);
}

describe("chat ownership helper", () => {
  it("reads the ownership token only from a valid qd_owner cookie", () => {
    const good = token(7);
    expect(
      ownerTokenFrom(
        new Request("http://localhost", {
          headers: { cookie: `theme=dark; qd_owner=${good}; other=1` },
        }),
      ),
    ).toBe(good);
    expect(
      ownerTokenFrom(new Request("http://localhost", { headers: { cookie: "qd_owner=short" } })),
    ).toBeNull();
    expect(
      ownerTokenFrom(
        new Request("http://localhost", { headers: { cookie: `qd_owner=${"a".repeat(129)}` } }),
      ),
    ).toBeNull();
    expect(
      ownerTokenFrom(new Request("http://localhost", { headers: { cookie: "qd_owner=a.b" } })),
    ).toBeNull();
    expect(ownerTokenFrom(new Request("http://localhost"))).toBeNull();
  });

  it("serialises the cookie HttpOnly, SameSite=Lax and Secure in production", () => {
    const value = ownerCookieHeader(token(8));
    expect(value).toMatch(
      /^qd_owner=888888888888888888888888; Path=\/; HttpOnly; SameSite=Lax; Max-Age=\d+$/,
    );
    expect(value).not.toContain("Secure");
    vi.stubEnv("NODE_ENV", "production");
    expect(ownerCookieHeader(token(8))).toContain("; Secure");
  });

  it("claims a chat for the first writer and refuses a different owner", () => {
    const chatId = "owner-helper-chat";
    const first = claimChatOwner(chatId, null);
    expect(first.ok).toBe(true);
    expect(first.cookie).toContain("qd_owner=");
    const issued = /qd_owner=([^;]+)/.exec(first.cookie ?? "")?.[1] ?? "";
    expect(issued.length).toBeGreaterThanOrEqual(16);

    expect(ownerMatches(chatId, null)).toBe(false);
    expect(ownerMatches(chatId, token(1))).toBe(false);
    expect(ownerMatches(chatId, issued)).toBe(true);

    const same = claimChatOwner(chatId, issued);
    expect(same.ok).toBe(true);
    expect(same.cookie).toBeUndefined();
    expect(claimChatOwner(chatId, token(1)).ok).toBe(false);
    expect(claimChatOwner("never-owned-chat", null).ok).toBe(true);
  });

  it("leaves legacy or directly seeded chats readable without an owner row", () => {
    expect(ownerMatches("unowned-legacy-chat", null)).toBe(true);
    expect(ownerMatches("unowned-legacy-chat", token(2))).toBe(true);
  });
});

let ipCounter = 0;
function generateRequest(chatId: string, cookie?: string | null): Request {
  ipCounter += 1;
  return new Request("http://localhost/api/generate-ui", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": `192.0.2.${ipCounter}`,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify({
      id: chatId,
      messages: [
        {
          role: "user",
          parts: [{ type: "text", text: "Compare phone insurance for my phone worth R5 000" }],
        },
      ],
    }),
  });
}

describe("chat ownership on routes", () => {
  it("sets the cookie on the first generate and refuses a mismatched live request", async () => {
    const pending: Promise<void>[] = [];
    const generate = createGenerateHandler(
      () => {
        throw new Error("Expected a deterministic comparison");
      },
      (task) => pending.push(task()),
    );
    const chatId = "owner-route-chat";
    const first = await generate(generateRequest(chatId, null));
    expect(first.status).toBe(200);
    const setCookie = first.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("qd_owner=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    const cookie = `qd_owner=${/qd_owner=([^;]+)/.exec(setCookie)?.[1]}`;
    await first.text();
    await Promise.all(pending);

    const wrong = await generate(generateRequest(chatId, `qd_owner=${token(9)}`));
    expect(wrong.status).toBe(403);
    expect(await wrong.json()).toMatchObject({
      error: "This comparison belongs to another session. Start a fresh comparison.",
    });
    expect(wrong.headers.get("set-cookie")).toBeNull();

    const missing = await generate(generateRequest(chatId, null));
    expect(missing.status).toBe(403);

    const same = await generate(generateRequest(chatId, cookie));
    expect(same.status).toBe(200);
    expect(same.headers.get("set-cookie")).toBeNull();
    await same.text();
    await Promise.all(pending);
  });

  it("hides an unfinished resume stream from a caller without the owner cookie", async () => {
    const chatId = "resume-owned-chat";
    const claimed = claimChatOwner(chatId, null);
    expect(claimed.ok).toBe(true);
    const cookie = `qd_owner=${/qd_owner=([^;]+)/.exec(claimed.cookie ?? "")?.[1]}`;
    const journal = await openRunJournal(chatId, { startRetention: false });
    await journal.push({ type: "start", messageId: "resume-turn" });
    try {
      const denied = await resume(
        new Request(`http://localhost/api/generate-ui/resume?id=${chatId}`, {
          headers: { "x-forwarded-for": "198.51.100.10" },
        }),
      );
      expect(denied.status).toBe(204);
      expect(await denied.text()).toBe("");

      const wrong = await resume(
        new Request(`http://localhost/api/generate-ui/resume?id=${chatId}`, {
          headers: { "x-forwarded-for": "198.51.100.11", cookie: `qd_owner=${token(6)}` },
        }),
      );
      expect(wrong.status).toBe(204);

      const controller = new AbortController();
      controller.abort();
      const allowed = await resume(
        new Request(`http://localhost/api/generate-ui/resume?id=${chatId}`, {
          headers: { "x-forwarded-for": "198.51.100.12", cookie },
          signal: controller.signal,
        }),
      );
      expect(allowed.status).toBe(200);
      await allowed.text();
    } finally {
      await journal.abort();
    }
  });
});
