import assert from "node:assert/strict";
import fixture from "../tests/fixtures/insurance/nedbank-quote.json" with { type: "json" };
import { reconcileNedbank } from "../src/lib/insurers/nedbank.ts";
import { comparePersonalLines, proportionalLossCents } from "../src/lib/engine/personal-lines.ts";
import { qualificationGaps } from "../src/lib/insurers/qualification.ts";

const mode = process.argv[2];
if (mode === "--compare" || mode === "--qualify") {
  try {
    let raw = "";
    process.stdin.setEncoding("utf8");
    for await (const chunk of process.stdin) {
      raw += chunk;
      if (raw.length > 1_000_000) throw Error();
    }
    const data = JSON.parse(raw);
    const result =
      mode === "--qualify"
        ? qualificationGaps(data)
        : comparePersonalLines(data.request, data.left, data.right, data.now);
    console.log(JSON.stringify(result, null, 2));
    if (result.status === "unavailable" || result.status === "invalid_input") process.exitCode = 1;
  } catch {
    console.error("Invalid offline scenario. Supply a single JSON object on stdin.");
    process.exitCode = 1;
  }
} else if (mode) {
  console.error("Expected --compare, --qualify or no arguments.");
  process.exitCode = 1;
} else replay();

function replay() {
  // Fixed offline binding for the two documented sample items only.
  const risks = [
    { assetId: "vehicle", kind: "car", itemReference: "1" },
    { assetId: "structure", kind: "building", itemReference: "2" },
  ];
  const receipt = reconcileNedbank(fixture.response, risks);
  assert.equal(receipt.status, "reconciled");
  assert.equal(receipt.price.totalCents, 64076);
  assert.equal(receipt.displayEligible, false);
  assert.equal(receipt.annualCents, null);
  assert.equal(receipt.monthlyCents, null);
  assert.equal(
    reconcileNedbank(fixture.response, [
      ...risks,
      { assetId: "possessions", kind: "contents", itemReference: "3" },
    ]).status,
    "unavailable",
  );
  // Naked's published example of average. Independent of the Nedbank receipt.
  assert.equal(proportionalLossCents(2_000_000, 5_000_000, 10_000_000), 1_000_000);
  console.log("Nedbank documentation example only. Offline, unavailable for customer quotes.");
  for (const item of receipt.price.items)
    console.log(item.kind, "including Sasria (cents)", item.premiumCents + item.sasriaCents);
  console.log("One policy total (cents)", receipt.price.totalCents);
  console.log("Unconfirmed", receipt.missing.join(", "));
  console.log("Contents unavailable from this fixture.");
}
