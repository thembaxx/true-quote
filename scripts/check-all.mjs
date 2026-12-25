// Runs every script check in order and exits non-zero if any of them
// fails, then the Vitest suites (pnpm check chains `vitest run` after
// this). No model, no network, no build.
//
// Only text-policy checks run here — the ones that scan source text rather
// than execute behaviour (field coverage by substring, the freeze list,
// contrast token math, type-ramp line rules, agent-text rules, the secret
// scan). Expanding tear failures instead of committing replay tokens is
// enforced there. Behaviour
// checks live in tests/unit/*.test.js under Vitest, where isolation,
// filtering and coverage come from the runner instead of this harness.

import "./lib/alias-hooks.mjs";

const checks = [
  ["coverage", await import("./field-coverage-check.mjs")],
  ["freeze", await import("./freeze-check.mjs")],
  ["contrast", await import("./contrast-check.mjs")],
  ["type", await import("./type-check.mjs")],
  ["agents", await import("./agent-text-check.mjs")],
  ["emdash", await import("./em-dash-check.mjs")],
  ["secrets", await import("./secret-check.mjs")],
  ["trends", await import("./eval-trend.mjs")],
  ["dead-exports", await import("./dead-export-check.mjs")],
  ["experiments", await import("./experiment-check.mjs")],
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
