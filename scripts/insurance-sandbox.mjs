import fixtures from "../tests/fixtures/insurance/root-gadgets.json" with { type: "json" };
import { gadgetAdapter } from "../src/lib/insurers/root-gadgets.ts";
import assert from "node:assert/strict";
import { parseArgs } from "node:util";
import { rootOption } from "../src/lib/insurers/root.ts";
import { QuoteFailure, runSandbox } from "../src/lib/insurers/gateway.ts";
import { exerciseProvider } from "../src/lib/insurers/registry.ts";
import { premiumCost } from "../src/lib/engine/insurance.ts";

const {
  values: { live, gadget },
} = parseArgs({ options: { live: { type: "boolean" }, gadget: { type: "boolean" } } });
if (!live && gadget) {
  // Only one retrieve response exists in the spec. Replay it at its issue
  // time, and prove the incomplete batch fails instead of borrowing terms.
  const signal = new AbortController().signal;
  const clock = () => Date.parse(fixtures.retrieved.created_at);
  const replay = (created) =>
    runSandbox(
      gadgetAdapter(async (_, ref) => {
        if (ref === undefined) return created;
        if (ref === fixtures.retrieved.quote_package_id) return fixtures.retrieved;
        throw new QuoteFailure("unavailable");
      }),
      signal,
      clock,
    );
  await assert.rejects(replay(fixtures.created), { code: "unavailable" });
  const {
    options: [verified],
  } = await replay([fixtures.created[0]]);
  assert.equal(verified.coverage, "theft_and_comprehensive");
  assert.equal(verified.premiumCents, 18749);
  assert.equal(verified.annualPremiumCents, 224988);
  assert.equal(verified.excessStatus, "unknown");
  console.log(
    "Historical Root fixture only. No network requests. Expired, no claim estimate.",
    verified,
  );
  console.log(
    "Theft only withheld. Root supplies no matching retrieval fixture. Incomplete batch rejected.",
  );
} else if (!live) {
  const sample = rootOption(fixtures.packageExample, "root_gadgets");
  assert.equal(sample.premiumCents, 18749);
  assert.equal(premiumCost(sample.premiumCents, false).annual, 224988);
  assert.equal(new Date(sample.expiresAt).toISOString(), "2023-02-10T11:17:09.747Z");
  console.log("Root documentation fixture passed. Historical example only. No network requests.");
} else if (process.env.INSURANCE_SANDBOX_ENABLED !== "1") {
  console.error("Sandbox disabled. See docs/insurance-sandbox.md.");
  process.exitCode = 1;
} else {
  try {
    const result = await exerciseProvider("root", gadget ? "gadget-v1" : "workbench-demo-v1");
    console.log("Root sandbox test only.", result);
  } catch (error) {
    console.error("Sandbox test failed.", error instanceof QuoteFailure ? error.code : "upstream");
    process.exitCode = 1;
  }
}
