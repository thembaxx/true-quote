import { it, expect, afterEach } from "vitest";
import { createHash } from "node:crypto";
import { OperationJournal } from "@/lib/insurers/rehearsal/journal";
import { rehearse } from "@/lib/insurers/rehearsal/workflow";
import { reviewGuide } from "@/lib/insurers/contracts/nedbank-guide";
import { reviewEvidence } from "@/lib/insurers/contracts/review";
import { readEvidenceJson } from "@/lib/insurers/contracts/json";
import { example, batched } from "../fixtures/insurance/scripted";
import { guideShapes } from "../fixtures/insurance/guide-shapes";
import fixture from "../fixtures/insurance/nedbank-quote.json";

it("pins the entire observed quote with the unknowns intact", () => {
  const r = reviewGuide(guideShapes, fixture);
  expect(r).toMatchObject({
    status: "example_matched",
    partnerValidated: false,
    displayEligible: false,
    missing: expect.arrayContaining(["independent_schedule", "item_mapping", "billing"]),
  });
  const f = structuredClone(fixture);
  f.response.quoteItems[0].items[0].premium.value = 293.41;
  f.response.quoteItems[1].items[0].premium.value = 341.7;
  expect(reviewGuide(guideShapes, f).status).toBe("fixture_drift");
  const g = structuredClone(guideShapes);
  g.motors.response.status = "SUCCESS";
  expect(reviewGuide(g, fixture).status).toBe("shape_drift");
  expect(reviewGuide({ ...guideShapes, lead: {} }, fixture).status).toBe("shape_drift");
});
const now = () => 20;
const journals: OperationJournal[] = [];
afterEach(() => {
  for (const j of journals.splice(0)) j.close();
});
function setup(lost?: "batch" | "quote") {
  const s = example("car", "car", "building");
  const state = batched(s, lost);
  const j = new OperationJournal();
  journals.push(j);
  return { ...state, s, run: (recover = false) => rehearse(s, state.adapter, j, { now, recover }) };
}
it("resolves a lost two-car batch once and completes separate building cover", async () => {
  const t = setup("batch");
  expect(await t.run()).toMatchObject({ reason: "outcome_unknown", stage: "batch" });
  expect(await t.run(true)).toMatchObject({ reason: "passed", writes: 2, lookups: 2, items: 3 });
  expect(t.calls).toEqual([
    "application",
    "batch",
    "lookup",
    "lookup",
    "mapping",
    "batch",
    "mapping",
    "quote",
    "verify",
  ]);
});
it("blocks status-only responses without a mapping and resumes read-only", async () => {
  const t = setup(),
    resolve = t.adapter.resolveBatch!;
  t.adapter.resolveBatch = async () => null;
  expect((await t.run()).reason).toBe("unresolved_mapping");
  expect(t.calls).not.toContain("quote");
  t.adapter.resolveBatch = resolve;
  expect((await t.run(true)).reason).toBe("passed");
});
it("blocks conflicting bindings on recovery and disallows switching submission modes", async () => {
  const t = setup("quote");
  await t.run();
  const original = t.adapter.resolveBatch!;
  t.adapter.resolveBatch = async (...args) => {
    const data = (await original(...args)) as { bindings: { item: string }[] };
    data.bindings[0].item = "another";
    return data;
  };
  expect(await t.run(true)).toMatchObject({ reason: "mismatch", stage: "mapping", writes: 0 });
  delete t.adapter.resolveBatch;
  expect((await t.run(true)).reason).toBe("changed_run");
});
it("accepts reordered keyed sets across recovery without replaying writes", async () => {
  const t = setup();
  expect((await t.run()).reason).toBe("passed");
  for (const record of t.records.values()) {
    if (record && typeof record === "object" && "policy" in record) {
      const q = record as typeof t.receipt;
      q.bindings.reverse();
      q.policy.assets.reverse();
      q.policy.price.items.reverse();
    }
  }
  expect(await t.run(true)).toMatchObject({ reason: "passed", writes: 0 });
});
it.each(["insured", "valuation", "conditions", "excess", "billing", "incident", "start"] as const)(
  "rejects a shared %s error even when quote and schedule agree",
  async (field) => {
    const t = setup();
    for (const p of [t.receipt.policy, t.schedule.observation.policy]) {
      const a = p.assets[0];
      if (field === "insured") a.sumInsuredCents++;
      if (field === "valuation") a.valuation = "trade";
      if (field === "conditions") a.termsKey = "other";
      if (field === "excess") a.excesses[0].components = [{ kind: "fixed", cents: 7 }];
      if (field === "billing") p.billing = { kind: "annual" };
      if (field === "incident") p.incidentRule = "per_asset";
      if (field === "start") p.start = "2027-01-02";
    }
    expect(await t.run()).toMatchObject({ reason: "mismatch", stage: "quote" });
  },
);
it("checks allocation per asset when totals agree", async () => {
  const t = setup();
  t.receipt.policy.price.items[0].premiumCents++;
  t.receipt.policy.price.items[1].premiumCents--;
  expect(await t.run()).toMatchObject({ reason: "mismatch", stage: "verify" });
});
it("rejects an ambiguous request before opening the application", async () => {
  const t = setup();
  t.s.requested[1].assetId = t.s.requested[0].assetId;
  expect(await t.run()).toMatchObject({ reason: "invalid_scenario", writes: 0 });
});
it("pins request terms across a restart", async () => {
  const t = setup("batch");
  await t.run();
  t.s.requested[0].sumInsuredCents++;
  expect(await t.run(true)).toMatchObject({ reason: "changed_run", writes: 0 });
});

const id = (n: number) => "id-" + n.toString(16).padStart(16, "0");
function redacted() {
  const response = structuredClone(fixture.response);
  response.quoteReferenceNumber = id(1);
  const bindings = response.quoteItems.map((g, i) => {
    g.items[0].itemreference = id(2 + i);
    return { assetId: id(4 + i), itemReference: id(2 + i), kind: i ? "building" : "car" };
  });
  return {
    issuer: id(8),
    edition: id(10),
    catalog: id(11),
    caseId: id(6),
    bindings,
    response,
    allocation: {
      quote: id(1),
      totalCents: 64076,
      items: [
        { assetId: id(4), itemReference: id(2), premiumCents: 29342, sasriaCents: 202 },
        { assetId: id(5), itemReference: id(3), premiumCents: 34169, sasriaCents: 363 },
      ],
    },
  };
}
function envelope(data: unknown = redacted()) {
  const artifact = JSON.stringify(data);
  return {
    artifact,
    manifest: {
      source: "redacted_example",
      partner: "nedbank",
      profile: "guide-2026-12-29",
      operation: "create_quote",
      scope: "bundle",
      products: ["car", "building"],
      caseId: id(6),
      reviewer: id(7),
      issuer: id(8),
      permission: id(9),
      edition: id(10),
      catalog: id(11),
      use: "local_review_only",
      redaction: "opaque_ids_v1",
      expected: "reconciled",
      issued: "2026-12-01",
      captured: "2026-12-02",
      retainUntil: "2027-01-01",
      sha256: createHash("sha256").update(artifact).digest("hex"),
    },
  };
}
const check = (x: unknown) => reviewEvidence(JSON.stringify(x), Date.parse("2026-12-29"));
it("restricts even a matched redacted receipt to review without identifiers", () => {
  expect(check(envelope())).toEqual({
    status: "requires_review",
    partnerValidated: false,
    displayEligible: false,
    source: "restricted_review",
  });
});
it.each([
  ["partner", "other", "unsupported_profile"],
  ["profile", "unknown", "unsupported_profile"],
  ["sha256", "a".repeat(64), "digest_mismatch"],
  ["operation", "lead", "invalid_manifest"],
  ["scope", "standalone", "scope_mismatch"],
  ["captured", "2026-12-30", "outside_window"],
  ["retainUntil", "2026-12-29", "outside_window"],
  ["use", "display", "invalid_manifest"],
  ["caseId", "not-an-alias", "invalid_manifest"],
  ["edition", id(42), "identity_mismatch"],
  ["catalog", id(42), "identity_mismatch"],
])("blocks manifest %s", (k, v, reason) => {
  const e = envelope();
  Object.assign(e.manifest, { [k]: v });
  expect(check(e).status).toBe(reason);
});
it("checks partner identifiers, monetary drift and sensitive fields without leaking input", () => {
  const data = redacted();
  data.response.quoteReferenceNumber = id(12);
  expect(check(envelope(data)).status).toBe("identity_mismatch");
  data.response.quoteReferenceNumber = id(1);
  data.allocation.items[0].premiumCents++;
  data.allocation.items[1].premiumCents--;
  expect(check(envelope(data)).status).toBe("component_mismatch");
  Object.assign(data.response, { secret: "private-marker" });
  const report = check(envelope(data));
  expect(report.status).toBe("schema_drift");
  expect(JSON.stringify(report)).not.toContain("private-marker");
});
it.each([
  '{"a":1,"a":2}',
  String.raw`{"a":1,"\u0061":2}`,
  '{"n":293.42000000000000001}',
  '{"n":1e3}',
  "[".repeat(21) + "]".repeat(21),
  " ".repeat(262145),
])("rejects unsafe lexical input %#", (raw) => {
  expect(() => readEvidenceJson(raw)).toThrow();
  expect(reviewEvidence(raw).status).toBe("invalid_input");
});
