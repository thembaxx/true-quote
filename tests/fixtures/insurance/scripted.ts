import type { Scenario, RehearsalAdapter, Write } from "@/lib/insurers/rehearsal/workflow";
import type { PersonalLinesPolicy } from "@/lib/engine/personal-lines";
import { expectedSchedule } from "./expected-schedule";

// Artificial test units only. No insurer, customer data or tariff.
export function example(...kinds: ("car" | "building" | "contents")[]): Scenario {
  return {
    run: "case-one",
    partner: "scripted",
    issuer: "fictional",
    edition: "v1",
    catalog: "list-1",
    riskRevision: "r1",
    start: "2027-01-01",
    scope: kinds.length === 1 ? "standalone" : "bundle",
    incidentRule: "highest",
    frequency: "monthly",
    requested: kinds.map((kind, i) => ({
      assetId: "asset-" + i,
      kind,
      termsKey: "example",
      valuation: kind === "car" ? "retail" : kind === "building" ? "rebuild" : "replacement",
      sumInsuredCents: 1000000 + i * 100000,
      perils: ["fire"],
      excesses: [{ peril: "fire", stacking: "sum", components: [{ kind: "fixed", cents: 5000 }] }],
    })),
    assets: kinds.map((kind, i) => ({ kind, assetId: "asset-" + i, code: "test-" + kind })),
  };
}

function observation(s: Scenario) {
  const identities = s.assets.map(({ kind, assetId }) => ({ kind, assetId }));
  const policy: PersonalLinesPolicy = {
    issuer: s.issuer,
    reference: "private-quote-" + s.run,
    riskRevision: s.riskRevision,
    start: s.start,
    issuedAt: 10,
    expiresAt: 30,
    billing: { kind: "monthly" },
    upfrontCents: 0,
    incidentRule: "highest",
    price: {
      items: identities.map((a) => ({ ...a, premiumCents: 9900, sasriaCents: 100 })),
      policyFeeCents: 0,
      discountCents: 0,
      totalCents: identities.length * 10000,
    },
    assets: identities.map((a, i) => ({
      ...a,
      termsKey: "example",
      valuation: a.kind === "building" ? "rebuild" : a.kind === "car" ? "retail" : "replacement",
      sumInsuredCents: 1000000 + i * 100000,
      perils: ["fire"],
      excesses: [{ peril: "fire", stacking: "sum", components: [{ kind: "fixed", cents: 5000 }] }],
    })),
  };
  return {
    application: "private-app",
    edition: s.edition,
    revision: "q1",
    status: "active",
    bindings: s.assets.map((a, i) => ({ ...a, item: "private-item-" + i })),
    policy,
  };
}

// Both records exist before any call. A fault in the create receipt cannot
// change the verification record. Neither is evidence from a real issuer.
export function scripted(s: Scenario, loseReply?: Write["step"]) {
  const receipt = observation(s);
  const schedule = {
    observation: expectedSchedule(s),
    annualCents: s.assets.length * 120000,
    instalments: 12,
    noLead: true,
  };
  const records = new Map<string, unknown>();
  const calls: string[] = [];
  const adapter: RehearsalAdapter = {
    partner: "scripted",
    issuer: "fictional",
    edition: "v1",
    catalog: "list-1",
    codes: { car: ["test-car"], building: ["test-building"] },
    prerequisitesMet: true,
    async write(id, op) {
      calls.push(op.step);
      if (records.has(id)) throw Error("Duplicate dispatch");
      let response;
      switch (op.step) {
        case "application":
          response = { application: "private-app" };
          break;
        case "risk":
          response = {
            application: op.application,
            binding: receipt.bindings.find((b) => b.assetId === op.asset.assetId),
          };
          break;
        case "batch":
          response = { status: "success" };
          break;
        case "quote":
          response = receipt;
          break;
        default:
          throw Error("Forbidden operation");
      }
      records.set(id, structuredClone(response));
      if (loseReply === op.step) {
        loseReply = undefined;
        throw Error("private-reply-lost");
      }
      return structuredClone(response);
    },
    async lookup(id) {
      calls.push("lookup");
      return structuredClone(records.get(id));
    },
    async verify(ref) {
      calls.push("verify");
      return ref === schedule.observation.policy.reference ? structuredClone(schedule) : null;
    },
  };
  return { adapter, receipt, schedule, calls, records };
}

export function batched(s: Scenario, loseReply?: Write["step"]) {
  const state = scripted(s, loseReply);
  const mappings = new Map<string, unknown>();
  const write = state.adapter.write;
  state.adapter.write = async (id, op, signal) => {
    if (op.step === "batch") {
      const members = new Set(op.assets.map((a) => a.assetId));
      mappings.set(id, {
        application: op.application,
        bindings: structuredClone(
          state.schedule.observation.bindings.filter((b) => members.has(b.assetId)),
        ).reverse(),
      });
    }
    return write(id, op, signal);
  };
  state.adapter.resolveBatch = async (_app, id) => {
    state.calls.push("mapping");
    return structuredClone(mappings.get(id));
  };
  return { ...state, mappings };
}
