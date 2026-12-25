import { afterAll, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GpRequest } from "@/lib/annual-handoff";
import { annualProvenance, bindAnnualTurn, claimAnnualRevision } from "@/lib/annual-revisions";
import { store, closeStore } from "@/lib/db";

const dir = await mkdtemp(join(tmpdir(), "annual-revisions-"));
vi.stubEnv("DATA_DIR", dir);
afterAll(async () => {
  closeStore();
  vi.unstubAllEnvs();
  await rm(dir, { force: true, recursive: true });
});

function request(source = "source", revision = 0): GpRequest {
  return {
    source,
    ids: ["bonitas-bonstart-plus", "discovery-essential-smart"],
    visits: 4,
    revision,
    requestId: crypto.randomUUID(),
    care: {
      gpVisitsPerYear: 4,
      specialistVisitsPerYear: 1,
      chronicMonthlyZar: 400,
      admissionsPerYear: 0,
    },
  };
}

describe("annual revision claims", () => {
  it("claims one revision at a time and binds its exact transported request", () => {
    const first = request();
    const insertSource = (turnId: string) =>
      store()
        .prepare(
          "INSERT INTO turns (turn_id, chat_id, at, body) VALUES (?, 'chat', 1786320000000, '[]')",
        )
        .run(turnId);
    insertSource("source");
    expect(claimAnnualRevision("chat", first)).toBe(true);
    expect(claimAnnualRevision("chat", { ...first, revision: 1 })).toBe(false);
    expect(claimAnnualRevision("wrong-chat", first)).toBe(false);
    expect(annualProvenance("source")).toBeNull();
    expect(
      bindAnnualTurn("result", {
        chatId: "chat",
        source: first.source,
        requestId: crypto.randomUUID(),
        revision: first.revision,
        pair: first.ids,
      }),
    ).toBe(false);
    expect(
      bindAnnualTurn("result", {
        chatId: "chat",
        source: "foreign",
        requestId: first.requestId,
        revision: first.revision,
        pair: first.ids,
      }),
    ).toBe(false);
    expect(
      bindAnnualTurn("result", {
        chatId: "chat",
        source: first.source,
        requestId: first.requestId,
        revision: first.revision,
        pair: [first.ids[1], first.ids[0]],
      }),
    ).toBe(false);
    expect(
      bindAnnualTurn("result", {
        chatId: "chat",
        source: first.source,
        requestId: first.requestId,
        revision: first.revision,
        pair: first.ids,
      }),
    ).toBe(true);
    expect(annualProvenance("result")?.requestId).toBe(first.requestId);
    expect(
      bindAnnualTurn("different-result", {
        chatId: "chat",
        source: first.source,
        requestId: first.requestId,
        revision: first.revision,
        pair: first.ids,
      }),
    ).toBe(false);
    insertSource("result");
    const descendant = request("result", 1);
    expect(claimAnnualRevision("chat", descendant)).toBe(true);
    expect(claimAnnualRevision("chat", request("result", 0))).toBe(false);
    expect(claimAnnualRevision("chat", { ...descendant, requestId: descendant.requestId })).toBe(
      false,
    );
  });
});
