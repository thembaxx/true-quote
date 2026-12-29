import assert from "node:assert/strict";
import { parseArgs } from "node:util";
import { rootOption } from "../src/lib/insurers/root.ts";
import { QuoteFailure } from "../src/lib/insurers/gateway.ts";
import { exerciseProvider } from "../src/lib/insurers/registry.ts";
import { premiumCost } from "../src/lib/engine/insurance.ts";

const {
  values: { live },
} = parseArgs({ options: { live: { type: "boolean" } } });
if (!live) {
  // Historical example from https://docs.rootplatform.com/reference/quote-package
  // Keep the original timestamp. No fixture can become a current offer.
  const sample = rootOption(
    {
      quote_package_id: "3822b8fb-43e7-43f7-94ad-63e94e6ce1e3",
      product_module_definition_id: "4889a9e0-d5f9-4971-8ac2-2175a9d15477",
      module: { type: "root_gadgets" },
      sum_assured: 1199900,
      base_premium: 14999,
      suggested_premium: 18749,
      created_at: "2023-02-03T11:17:09.747Z",
      currency: "ZAR",
      billing_frequency: "monthly",
    },
    "root_gadgets",
  );
  assert.equal(sample.premiumCents, 18749);
  assert.equal(premiumCost(sample.premiumCents, false).annual, 224988);
  assert.equal(new Date(sample.expiresAt).toISOString(), "2023-02-10T11:17:09.747Z");
  console.log("Root documentation fixture passed. Historical example only. No network requests.");
} else if (process.env.INSURANCE_SANDBOX_ENABLED !== "1") {
  console.error("Sandbox disabled. See docs/insurance-sandbox.md.");
  process.exitCode = 1;
} else {
  try {
    const result = await exerciseProvider("root", "workbench-demo-v1");
    console.log("Root sandbox test only.", result);
  } catch (error) {
    console.error("Sandbox test failed.", error instanceof QuoteFailure ? error.code : "upstream");
    process.exitCode = 1;
  }
}
