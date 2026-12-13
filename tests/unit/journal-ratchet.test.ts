// Journal ratchet fixtures (plan 037 Stream B.2 / shipping item 4): failed
// and aborted turns from the local journal (`pnpm journal:fixtures`, 77
// drafts since builder primacy) converted into grounding fixtures. The
// journal stores no user text or tool inputs, so each fixture replays the
// turn's tool with synthetic inputs over the current rate tables and
// asserts the built spec still verifies and carries the draft's products.
// Turn IDs are provenance only; no journal data is read at test time.
//
// Draft groups converted here:
// - medical search (all five schemes in one turn):
//   1ff5001c-6b5c-410d-81a9-00d2671b5c08 and siblings
// - credit-card limit search (Capitec/FNB/Nedbank):
//   c11cd348-be81-40a9-b0a2-ae47279c9d80 and siblings
// - phone insurance (Naked/Santam/Outsurance):
//   a93626c3-67d3-4ceb-8a3d-ea55b39c862b (the grounding coverage gap)

import { describe, expect, it } from "vitest";
import { buildSpecFromToolParts } from "@/lib/deterministic-spec";
import { tools } from "@/lib/tools";
import { readGrounding, verifySpec } from "@/lib/verify/grounding";

async function executeAndVerify(
  tool: keyof typeof tools,
  args: Record<string, unknown>,
): Promise<{ spec: ReturnType<typeof buildSpecFromToolParts>; productIds: string[] }> {
  const output = await tools[tool].execute(args as never, {
    toolCallId: `ratchet-${tool}`,
    messages: [],
    context: {} as never,
  });
  const parts = [{ type: `tool-${tool}`, output }];
  const spec = buildSpecFromToolParts(parts);
  expect(spec, `${tool} builder produces a spec`).not.toBeNull();
  const report = verifySpec(spec!, parts);
  expect(report.ok, `${tool} built spec verifies: ${report.errors.join("; ")}`).toBe(true);
  expect(report.figures).toBeGreaterThan(0);
  const productIds = [...readGrounding(parts).rows.values()].map((row) => row.productId);
  return { spec, productIds };
}

describe("journal ratchet: medical drafts", () => {
  it("medical search builds and verifies with every drafted scheme traced", async () => {
    const { productIds } = await executeAndVerify("searchMedicalPlans", {
      children: 2,
      adults: 2,
      childAges: [7, 9],
    });
    for (const drafted of [
      "bonitas-bonstart-plus",
      "discovery-essential-smart",
      "momentum-evolve",
      "medihelp-medmove",
      "bestmed-beat1",
    ]) {
      expect(productIds, drafted).toContain(drafted);
    }
  });

  it("medical year builds and verifies annually", async () => {
    const { productIds } = await executeAndVerify("planMedicalYear", {
      children: 2,
      adults: 2,
      childAges: [7, 9],
    });
    expect(productIds.length).toBeGreaterThan(0);
  });
});

describe("journal ratchet: credit-card limit drafts", () => {
  it("card limit search builds and verifies with the drafted banks traced", async () => {
    const { productIds } = await executeAndVerify("searchCreditCards", {
      desiredLimitZar: 30000,
    });
    for (const drafted of ["capitec-credit-card", "fnb-credit-card", "nedbank-credit-card"]) {
      expect(productIds, drafted).toContain(drafted);
    }
  });
});

describe("journal ratchet: phone insurance draft (coverage gap)", () => {
  it("phone insurance builds and verifies with the drafted insurers traced", async () => {
    const { productIds } = await executeAndVerify("searchInsuranceQuotes", {
      product: "phone",
      sumInsuredZar: 15000,
    });
    for (const drafted of ["naked-phone", "santam-phone", "outsurance-phone"]) {
      expect(productIds, drafted).toContain(drafted);
    }
  });
});
