import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it, expect, vi, afterEach } from "vitest";
import { POST } from "@/app/api/partners/route";
import { store, closeStore } from "@/lib/db";
import { priorities } from "@/lib/partner";

afterEach(() => {
  closeStore();
  vi.unstubAllEnvs();
});
const call = (body: object) =>
  POST(
    new Request("http://localhost/api/partners", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
const offer = { name: "Fixture", provider: "Test", monthlyZar: 100, savedAt: 1 };
it("streams independent picks to both sides, then closes both views", async () => {
  vi.stubEnv("DATA_DIR", mkdtempSync(join(tmpdir(), "qd-room-")));
  const { host, guest } = await (await call({ action: "start", offers: [offer] })).json();
  const readers = await Promise.all(
    [host, guest].map(async (key) => (await call({ action: "watch", key })).body!.getReader()),
  );
  const views = () =>
    Promise.all(
      readers.map(async (reader) =>
        JSON.parse(new TextDecoder().decode((await reader.read()).value)),
      ),
    );
  try {
    expect((await views()).map((x) => x.revision)).toEqual([0, 0]);
    const votes = await Promise.all(
      [host, guest].map((key, i) =>
        call({ action: "vote", key, pick: 0, priority: priorities[i] }),
      ),
    );
    expect(votes.map((v) => v.headers.get("X-Room-Revision")).sort()).toEqual(["1", "2"]);
    for (const v of await views()) {
      expect(v.owner.priority).toBe(priorities[0]);
      expect(v.partner.priority).toBe(priorities[1]);
    }
    const vote = { action: "vote", key: host, pick: 0, priority: priorities[0] };
    const proposal = { id: crypto.randomUUID(), text: "Check the exclusions" };
    expect((await call({ ...vote, reviewed: [1] })).status).toBe(400);
    expect(
      (await call({ ...vote, comments: ["Which exclusions?"], reviewed: [0], proposal })).ok,
    ).toBe(true);
    const [first] = await views();
    expect(first.owner.comments).toEqual(["Which exclusions?"]);
    expect(first.owner.reviewed).toEqual([0]);
    expect(first.owner.seen).toBeUndefined();
    const accepted = first.owner.proposal.id;
    expect((await call({ ...vote, key: guest, accepted })).ok).toBe(true);
    await views();
    expect((await call({ ...vote })).ok).toBe(true);
    await views();
    expect((await call({ ...vote, proposal })).ok).toBe(true);
    expect((await views())[0].owner.proposal.id).not.toBe(accepted);
    expect((await call({ action: "end", key: guest })).status).toBe(403);
    expect((await call({ action: "end", key: host })).status).toBe(204);
    expect((await call({ action: "watch", key: guest })).status).toBe(410);
    expect((await readers[0].read()).done).toBe(true);
  } finally {
    await Promise.all(readers.map((r) => r.cancel()));
  }
});
it("excludes private properties and expires rooms", async () => {
  vi.stubEnv("DATA_DIR", mkdtempSync(join(tmpdir(), "qd-room-")));
  expect((await call({ action: "start", offers: [{ ...offer, evidence: {} }] })).status).toBe(400);
  const { guest } = await (await call({ action: "start", offers: [offer] })).json();
  store().exec("UPDATE partner_rooms SET expires=0");
  expect((await call({ action: "watch", key: guest })).status).toBe(410);
});

it("rejects changes from either side in view-only rooms and allows revocation", async () => {
  vi.stubEnv("DATA_DIR", mkdtempSync(join(tmpdir(), "qd-room-")));
  const { host, guest } = await (
    await call({ action: "start", offers: [offer], readOnly: true })
  ).json();
  const reader = (await call({ action: "watch", key: guest })).body!.getReader();
  try {
    expect(JSON.parse(new TextDecoder().decode((await reader.read()).value)).readOnly).toBe(true);
    for (const key of [guest, host])
      expect(
        (await call({ action: "vote", key, priority: "", pick: 0, comments: ["edit"] })).status,
      ).toBe(403);
    expect((await call({ action: "end", key: host })).status).toBe(204);
    expect((await call({ action: "watch", key: guest })).status).toBe(410);
  } finally {
    await reader.cancel();
  }
});

it("withholds priorities on the wire until both choose while reactions stay visible", async () => {
  vi.stubEnv("DATA_DIR", mkdtempSync(join(tmpdir(), "qd-room-")));
  const { host, guest } = await (
    await call({ action: "start", blind: true, offers: [offer] })
  ).json();
  const vote = { action: "vote", pick: null };
  await call({ ...vote, key: host, priority: priorities[0], reactions: ["Concerned"] });
  const reader = (await call({ action: "watch", key: guest })).body!.getReader();
  const read = async () => JSON.parse(new TextDecoder().decode((await reader.read()).value));
  try {
    const first = await read();
    expect(first.owner.priority).toBe("");
    expect(first.owner.reactions).toEqual(["Concerned"]);
    await call({ ...vote, key: guest, priority: priorities[1] });
    expect((await read()).owner.priority).toBe(priorities[0]);
  } finally {
    await reader.cancel();
  }
});

it("prevents editing the budget under an existing agreement", async () => {
  vi.stubEnv("DATA_DIR", mkdtempSync(join(tmpdir(), "qd-room-")));
  const { host } = await (await call({ action: "start", offers: [offer] })).json();
  const vote = { action: "vote", key: host, pick: 0, priority: "" };
  const proposal = { id: crypto.randomUUID(), text: "Review", budget: 12345 };
  expect((await call({ ...vote, proposal })).status).toBe(400);
  expect((await call({ ...vote, proposal: { ...proposal, expenses: 0 } })).ok).toBe(true);
  const reader = (await call({ action: "watch", key: host })).body!.getReader();
  try {
    const saved = JSON.parse(new TextDecoder().decode((await reader.read()).value)).owner.proposal;
    expect(saved.budget).toBe(12345);
    expect((await call({ ...vote, proposal: { ...saved, budget: 12346 } })).status).toBe(409);
  } finally {
    await reader.cancel();
  }
});

it("protects approvals from stale tabs and supports withdrawal", async () => {
  vi.stubEnv("DATA_DIR", mkdtempSync(join(tmpdir(), "qd-room-")));
  const { host: key, guest } = await (await call({ action: "start", offers: [offer] })).json();
  const vote = { action: "vote", key, priority: "", pick: 0, sequence: 0 };
  expect((await call({ ...vote, approved: 0 })).status).toBe(400);
  expect((await call({ ...vote, resolved: [0] })).status).toBe(400);
  expect((await call({ ...vote, reviewed: [0], approved: 0 })).ok).toBe(true);
  expect((await call(vote)).status).toBe(409);
  expect((await call({ ...vote, key: guest })).ok).toBe(true);
  expect((await call({ ...vote, sequence: 1 })).ok).toBe(true);
  const reader = (await call({ action: "watch", key: guest })).body!.getReader();
  try {
    const view = JSON.parse(new TextDecoder().decode((await reader.read()).value));
    expect(view.owner.sequence).toBe(2);
    expect(view.owner.approved).toBeUndefined();
  } finally {
    await reader.cancel();
  }
});
