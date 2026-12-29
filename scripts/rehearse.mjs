import assert from "node:assert/strict";
import { OperationJournal } from "../src/lib/insurers/rehearsal/journal.ts";
import { rehearse } from "../src/lib/insurers/rehearsal/workflow.ts";
import { example, scripted } from "../tests/fixtures/insurance/scripted.ts";

if (
  !process.allowedNodeEnvironmentFlags.has("--allow-net") ||
  !process.permission ||
  process.permission.has("net") ||
  process.argv.length !== 2
) {
  console.error(
    "Use pnpm insurance:rehearse without arguments on Node 26 in network-disabled mode.",
  );
  process.exitCode = 1;
} else {
  const journal = new OperationJournal();
  try {
    const scenarios = [
      ["motor", example("car"), "passed"],
      ["building", example("building"), "passed"],
      ["bundle", example("car", "building"), "passed"],
      ["contents", example("contents"), "unsupported"],
      ["expired", example("car"), "not_current"],
      ["partial", example("car", "building"), "mismatch"],
      ["lost", example("car"), "outcome_unknown"],
    ];
    for (const [name, input, expected] of scenarios) {
      input.run = name;
      const test = scripted(input, name === "lost" ? "quote" : undefined);
      if (name === "partial") test.receipt.policy.assets.pop();
      const now = () => (name === "expired" ? 30 : 20);
      const report = await rehearse(input, test.adapter, journal, { now });
      assert.equal(report.reason, expected);
      console.log(name, JSON.stringify(report));
      if (name === "lost") {
        const recovered = await rehearse(input, test.adapter, journal, { now, recover: true });
        assert.equal(recovered.reason, "passed");
        assert.equal(recovered.writes, 0);
        console.log("recovered", JSON.stringify(recovered));
      }
    }
  } finally {
    journal.close();
  }
}
