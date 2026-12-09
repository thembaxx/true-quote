// Runs every check in order and exits non-zero if any of them fails.
// Run with `pnpm check`. No model, no network, no build.

import "./lib/alias-hooks.mjs";

const checks = [
  ["grounding", await import("./grounding-check.mjs")],
  ["engines", await import("./engine-check.mjs")],
  ["freshness", await import("./freshness-check.mjs")],
  ["summary", await import("./summary-check.mjs")],
  ["pdf", await import("./pdf-check.mjs")],
  ["properties", await import("./property-check.mjs")],
  ["impossible", await import("./impossible-check.mjs")],
  ["decisions", await import("./decision-check.mjs")],
  ["inline", await import("./inline-check.mjs")],
  ["saved", await import("./saved-quotes-check.mjs")],
  ["intake", await import("./intake-check.mjs")],
  ["compare", await import("./compare-check.mjs")],
  ["coverage", await import("./field-coverage-check.mjs")],
  ["freeze", await import("./freeze-check.mjs")],
  ["assumptions", await import("./assumptions-check.mjs")],
  ["privacy", await import("./privacy-check.mjs")],
  ["ratelimit", await import("./rate-limit-check.mjs")],
  ["contrast", await import("./contrast-check.mjs")],
  ["type", await import("./type-check.mjs")],
  ["agents", await import("./agent-text-check.mjs")],
];

let failed = 0;
let total = 0;

for (const [name, check] of checks) {
  console.log("");
  const result = await check.run();
  console.log(`  [${name}]`);
  failed += result.failed;
  total += result.total;
}

console.log(`\n${checks.length} checks, ${total} cases, ${failed} failing`);
process.exit(failed === 0 ? 0 : 1);
