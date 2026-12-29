import { afterEach, it, expect, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { OperationJournal } from "@/lib/insurers/rehearsal/journal";
import { rehearse } from "@/lib/insurers/rehearsal/workflow";
import { example, scripted } from "../fixtures/insurance/scripted";

const now = () => 20;
const journals = new Set<OperationJournal>();
function open(file?: string) {
  const j = new OperationJournal(file);
  journals.add(j);
  return j;
}
afterEach(() => {
  for (const j of journals) j.close();
  journals.clear();
  vi.unstubAllGlobals();
});
function setup(s = example("car")) {
  const j = open();
  const state = scripted(s);
  return {
    ...state,
    s,
    run: (options: Partial<Parameters<typeof rehearse>[3]> = {}) =>
      rehearse(s, state.adapter, j, { now, ...options }),
  };
}
it("permits only scripted quote operations and returns no identifiers or amounts", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const { run, calls } = setup(example("car", "car", "building"));
  const report = await run();
  expect(report).toMatchObject({
    reason: "passed",
    stage: "closed",
    source: "simulation",
    displayEligible: false,
    items: 3,
  });
  expect(calls).toEqual(["application", "risk", "risk", "risk", "quote", "verify"]);
  expect(JSON.stringify(report)).not.toMatch(/private|fictional|premium|asset-/);
  expect(fetch).not.toHaveBeenCalled();
});
it("accepts reordered item evidence by identity", async () => {
  const { schedule, run } = setup(example("building", "car"));
  schedule.observation.bindings.reverse();
  schedule.observation.policy.assets.reverse();
  schedule.observation.policy.price.items.reverse();
  expect((await run()).reason).toBe("passed");
});
it("blocks unsupported lines unless a separate adapter declares the product", async () => {
  const { run, adapter, calls } = setup(example("contents"));
  expect((await run()).reason).toBe("unsupported");
  expect(calls).toHaveLength(0);
  adapter.codes.contents = ["test-contents"];
  expect((await run()).reason).toBe("passed");
});
it("requires exact scenario, catalog, scope and confirmed prerequisites before writes", async () => {
  const { s, run, calls, adapter } = setup();
  adapter.prerequisitesMet = false;
  expect((await run()).reason).toBe("prerequisites");
  adapter.prerequisitesMet = true;
  s.catalog = "old";
  expect((await run()).reason).toBe("unsupported");
  s.scope = "bundle";
  expect((await run()).reason).toBe("invalid_scenario");
  s.assets.push(s.assets[0]);
  expect((await run()).reason).toBe("invalid_scenario");
  expect(calls).toHaveLength(0);
});
it("rejects attempted evidence promotion", async () => {
  const s = example("car");
  expect(
    (await rehearse({ ...s, source: "sandbox" }, scripted(s).adapter, open(), { now })).reason,
  ).toBe("invalid_scenario");
});
type State = ReturnType<typeof setup>;
const changes: [string, (state: State) => void][] = [
  ["partial", (t) => t.receipt.policy.assets.pop()],
  ["currency", (t) => Object.assign(t.receipt.policy.price, { currency: "USD" })],
  ["fee", (t) => t.receipt.policy.price.policyFeeCents++],
  ["one cent", (t) => t.receipt.policy.price.totalCents++],
  ["unpriced peril", (t) => (t.receipt.policy.assets[0].excesses = [])],
  ["supersession", (t) => (t.schedule.observation.revision = "q2")],
  ["quote identity", (t) => (t.schedule.observation.policy.reference = "other")],
  ["risk revision", (t) => (t.receipt.policy.riskRevision = "other")],
  ["issuer", (t) => (t.schedule.observation.policy.issuer = "other")],
  ["withdrawal", (t) => (t.schedule.observation.status = "withdrawn")],
  [
    "excess",
    (t) =>
      (t.schedule.observation.policy.assets[0].excesses[0].components = [
        { kind: "fixed", cents: 0 },
      ]),
  ],
  ["billing", (t) => (t.schedule.observation.policy.billing = { kind: "annual" })],
  ["annual", (t) => t.schedule.annualCents++],
  ["count", (t) => t.schedule.instalments--],
  ["lead", (t) => (t.schedule.noLead = false)],
  ["binding", (t) => (t.schedule.observation.bindings[0].item = "other")],
  ["copy without verification", (t) => (t.adapter.verify = async () => t.receipt)],
  ["missing check", (t) => (t.adapter.verify = async () => null)],
];
it.each(changes)("rejects %s", async (_, change) => {
  const t = setup();
  change(t);
  expect(["unverified", "mismatch", "invalid_response"]).toContain((await t.run()).reason);
});
it("rejects duplicate references before quoting", async () => {
  const { receipt, calls, run } = setup(example("car", "car"));
  receipt.bindings[1].item = receipt.bindings[0].item;
  expect((await run()).reason).toBe("mismatch");
  expect(calls).not.toContain("quote");
});
it("uses the exclusive expiry boundary, including during verification", async () => {
  for (const time of [9, 10, 29, 30, 31]) {
    expect((await setup().run({ now: () => time })).reason).toBe(
      time >= 10 && time < 30 ? "passed" : "not_current",
    );
  }
  let time = 29;
  expect((await setup().run({ now: () => time++ })).reason).toBe("not_current");
});
it.each(["application", "risk", "quote"] as const)(
  "recovers a lost %s reply after reopening a disk journal",
  async (step) => {
    const dir = mkdtempSync(join(tmpdir(), "offline-quote-")),
      file = join(dir, "ops.sqlite");
    const s = example("car"),
      { adapter, calls } = scripted(s, step);
    const first = new OperationJournal(file);
    try {
      try {
        const result = await rehearse(s, adapter, first, { now });
        expect(result).toMatchObject({ stage: step, reason: "outcome_unknown" });
        expect(JSON.stringify(result)).not.toContain("private");
      } finally {
        first.close();
      }
      expect(readFileSync(file).includes("private")).toBe(false);
      const second = new OperationJournal(file);
      try {
        expect((await rehearse(s, adapter, second, { now })).reason).toBe("duplicate");
        expect((await rehearse(s, adapter, second, { now, recover: true })).reason).toBe("passed");
        expect(calls.filter((x) => x !== "lookup")).toEqual([
          "application",
          "risk",
          "quote",
          "verify",
        ]);
      } finally {
        second.close();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },
);
it("never retries an ambiguous response when lookup is inconclusive", async () => {
  const { run, adapter, calls } = setup();
  adapter.write = vi.fn(async () => {
    throw Error("private failure");
  });
  expect((await run()).reason).toBe("outcome_unknown");
  expect(await run({ recover: true })).toMatchObject({ reason: "outcome_unknown", writes: 0 });
  expect(adapter.write).toHaveBeenCalledTimes(1);
  expect(calls).toEqual(["lookup"]);
});
it("rejects concurrent dispatch, changed input and conflicting recovery", async () => {
  const { run, s, calls, adapter } = setup();
  const pair = await Promise.all([run(), run()]);
  expect(pair.map((x) => x.reason).sort()).toEqual(["duplicate", "passed"]);
  expect(calls.filter((c) => c === "application")).toHaveLength(1);
  adapter.lookup = async () => ({ application: "private-conflict" });
  expect((await run({ recover: true })).reason).toBe("mismatch");
  s.riskRevision = "changed";
  expect((await run({ recover: true })).reason).toBe("changed_run");
});
it("rejects recovery against a missing journal without dispatching anything", async () => {
  const { run, calls } = setup();
  expect(await run({ recover: true })).toMatchObject({ reason: "changed_run", writes: 0 });
  expect(calls).toHaveLength(0);
});
it("blocks conflicting policy evidence across runs for the same immutable quote", async () => {
  const { run, s, receipt, schedule } = setup();
  expect((await run()).reason).toBe("passed");
  s.run = "second";
  s.frequency = "annual";
  for (const q of [receipt, schedule.observation]) q.policy.billing = { kind: "annual" };
  schedule.annualCents = 10000;
  schedule.instalments = 1;
  expect(await run()).toMatchObject({ reason: "mismatch", stage: "verify" });
});
it.each([429, 503])("keeps an ambiguous %i reserved and never retries the write", async (code) => {
  const { adapter, run } = setup();
  adapter.write = vi.fn(async () => {
    throw Error(String(code));
  });
  expect((await run()).reason).toBe("outcome_unknown");
  expect((await run()).reason).toBe("duplicate");
  expect(adapter.write).toHaveBeenCalledTimes(1);
});
it("honours pre-dispatch cancellation and bounds a stalled write", async () => {
  const { run, adapter } = setup();
  expect(await run({ signal: AbortSignal.abort() })).toMatchObject({
    reason: "cancelled",
    writes: 0,
  });
  adapter.write = async () => new Promise(() => {});
  expect(await run({ timeoutMs: 30 })).toMatchObject({ reason: "outcome_unknown", writes: 1 });
  expect((await run()).reason).toBe("duplicate");
});
