import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { GpRequest } from "@/lib/annual-handoff";
import type { TurnRecord } from "@/lib/runs";
import type { CheckPart } from "@/lib/verify/grounding";

const DATA_DIR = mkdtempSync(join(tmpdir(), "truequote-annual-proof-"));
process.env.DATA_DIR = DATA_DIR;

const { annualProof, gpHandoffSecretConfigured, verifiedAnnualRequest } =
  await import("@/lib/annual-proof");
const { closeStore } = await import("@/lib/db");

afterEach(() => {
  vi.unstubAllEnvs();
});

afterAll(() => {
  closeStore();
});

const care = {
  gpVisitsPerYear: 4,
  specialistVisitsPerYear: 1,
  chronicMonthlyZar: 400,
  admissionsPerYear: 0,
};
const inputs = { children: 2, childAges: [8, 8], adults: 2, ...care };
const parts: CheckPart[] = [{ type: "tool-planMedicalYear", output: { inputs } }];
const ids: [string, string] = ["bonitas-bonstart-plus", "discovery-essential-smart"];
const request: GpRequest = {
  source: "proof-turn",
  ids,
  visits: 4,
  revision: 0,
  requestId: crypto.randomUUID(),
  care,
};
function turn(proof?: string): TurnRecord {
  return {
    turnId: "proof-turn",
    chatId: "proof-chat",
    at: Date.now(),
    ok: true,
    aborted: false,
    figures: ids.length,
    traced: ids.length,
    calls: 1,
    errorCount: 0,
    rows: ids.map((productId) => ({
      productId,
      category: "medical",
      provider: "Scheme",
      name: "Plan",
      monthlyZar: 1000,
      finePrintCatch: "Check the terms.",
    })),
    annualProof: proof,
  } as unknown as TurnRecord;
}

describe("annual handoff proofs", () => {
  it("fails closed in production when GP_HANDOFF_SECRET is unset", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("GP_HANDOFF_SECRET", "");
    expect(gpHandoffSecretConfigured()).toBe(false);
    expect(annualProof(request.source, parts)).toBeUndefined();
    expect(verifiedAnnualRequest("proof-chat", request, turn(), parts)).toBeNull();
  });

  it("signs and verifies annual reruns with the configured shared secret", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("GP_HANDOFF_SECRET", "shared-handoff-secret");
    expect(gpHandoffSecretConfigured()).toBe(true);
    const proof = annualProof(request.source, parts);
    expect(proof).toMatch(/^[0-9a-f]{64}$/);
    expect(verifiedAnnualRequest("proof-chat", request, turn(proof), parts)).not.toBeNull();
    // A replayed proof from another secret or missing proof is rejected.
    vi.stubEnv("GP_HANDOFF_SECRET", "another-shared-secret");
    expect(verifiedAnnualRequest("proof-chat", request, turn(proof), parts)).toBeNull();
    expect(verifiedAnnualRequest("proof-chat", request, turn(), parts)).toBeNull();
  });

  it("keeps the per-process fallback outside production", () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("GP_HANDOFF_SECRET", "");
    expect(annualProof(request.source, parts)).toMatch(/^[0-9a-f]{64}$/);
  });
});
