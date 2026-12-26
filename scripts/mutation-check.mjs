// Mutation harness for the checks themselves: plant a small fault in a
// hardened path, run the suite that should catch it, and require a failure.
// A surviving mutation means the eval is not actually pinning that
// behaviour — the same discipline as the hand-planted tear bugs, automated
// for the Vitest evals. Each mutation restores its file byte-for-byte, and
// the harness refuses to start over a dirty target file (concurrent work
// in this tree is never mutated). Nightly, not per-push: each fault costs
// a targeted Vitest run. Run with `pnpm test:mutations`.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const VITEST = join(ROOT, "node_modules", "vitest", "vitest.mjs");

const MUTATIONS = [
  {
    id: "grounding-category-mismatch-disabled",
    file: "src/lib/verify/grounding.ts",
    replacements: [{ find: "row.category !== props.category", replace: "false" }],
    tests: ["tests/unit/grounding.test.js", "tests/unit/grounding-fuzz.test.js"],
    why: "a card relabelled to another category must fail category_mismatch",
  },
  {
    id: "grounding-rank-position-disabled",
    file: "src/lib/verify/grounding.ts",
    replacements: [
      {
        find: "if (!expected.includes(entry.row.rank) && !seen.has(offence)) {",
        replace: "if (false && !seen.has(offence)) {",
      },
    ],
    tests: ["tests/unit/grounding.test.js", "tests/unit/grounding-fuzz.test.js"],
    why: "wrong rank props (badge on the wrong card) must fail rank_mismatch",
  },
  {
    id: "intake-beyond-range-disabled",
    file: "src/lib/intake.ts",
    replacements: [
      { find: "(stated.children ?? 0) > 10", replace: "(stated.children ?? 0) > 999" },
      {
        find: "countMentions(segment, CHILD_NOUNS_INT, { skipAdultDependants: true }),\n        11,\n        99,",
        replace:
          "countMentions(segment, CHILD_NOUNS_INT, { skipAdultDependants: true }),\n        999,\n        1000,",
      },
    ],
    tests: ["tests/unit/routing-corpus.test.js", "tests/unit/intake.test.js"],
    why: "households past the priced range must be refused, not asked",
  },
  {
    id: "medical-child-premium-doubled",
    file: "src/lib/engine/medical.ts",
    replacements: [
      {
        find: "toCents(plan.childMonthlyZar) * chargedChildren",
        replace: "toCents(plan.childMonthlyZar) * chargedChildren * 2",
      },
    ],
    tests: ["tests/unit/properties.test.js"],
    why: "the premium must be exactly the published principal/adult/child rates",
  },
  {
    id: "decision-window-inflated",
    file: "src/lib/decisions.ts",
    replacements: [
      {
        find: "export const DECISION_WINDOW_MS = 10 * 60_000;",
        replace: "export const DECISION_WINDOW_MS = 9_999 * 60_000;",
      },
    ],
    tests: ["tests/unit/decisions.test.js"],
    why: "an expired proposal must refuse to bind",
  },
  {
    id: "gate-card-fields-emptied",
    file: "src/lib/gate-card.ts",
    replacements: [
      {
        find: "fields: [...input.missing].slice(0, 8)",
        replace: "fields: [...input.missing].slice(0, 0)",
      },
    ],
    tests: ["tests/unit/gate-card.test.ts"],
    why: "the intake card must ask for exactly the missing fields",
  },
  {
    id: "flovia-error-echoes-provider-body",
    file: "src/lib/flovia.ts",
    replacements: [
      {
        find: "const message = `Flovia generation refused (${code}).`;",
        replace:
          'const message = `Flovia generation refused (${code}): ${typeof error.message === "string" ? error.message : ""}`;',
      },
    ],
    tests: ["tests/unit/flovia-chaos.test.js"],
    why: "provider error text must never reach our error messages (sentinel leak)",
  },
  {
    id: "model-gone-detection-disabled",
    file: "src/lib/model-fallback.ts",
    replacements: [
      { find: "if (modelNamed && gone) return true;", replace: "if (false) return true;" },
      {
        find: 'return statusCode === 404 && (modelNamed || lower.includes("models/"));',
        replace: "return false;",
      },
    ],
    tests: ["tests/unit/provider-chaos.test.js"],
    why: "a model-gone error against the current stage must retire it",
  },
  {
    id: "route-stream-tap-disabled",
    file: "src/app/api/generate-ui/route.ts",
    replacements: [
      {
        find: 'if (part.type === "error") noteRetired(part.error);',
        replace: "if (false) noteRetired(part.error);",
      },
      {
        // Single-line find: working-tree line endings (CRLF on Windows)
        // must not matter. The 8-space indent is unique to the catch body
        // (onError's call sits mid-line with different context).
        find: "        noteRetired(error);",
        replace: "        void 0;",
      },
    ],
    tests: ["tests/unit/provider-chaos.test.js"],
    why: "a stream-level model-gone error must retire the stage for the retry",
  },
];

function countOccurrences(haystack, needle) {
  return haystack.split(needle).length - 1;
}

function runSuite(testFiles) {
  const dir = mkdtempSync(join(tmpdir(), "quotedesk-mutations-"));
  const report = join(dir, "result.json");
  try {
    execFileSync(
      process.execPath,
      [VITEST, "run", "--reporter=json", "--outputFile", report, ...testFiles],
      {
        cwd: ROOT,
        encoding: "utf8",
        timeout: 240_000,
        stdio: "pipe",
      },
    );
    return { caught: false };
  } catch (error) {
    // A launch failure, collection error or timeout does not prove a test
    // detected the planted fault. Require an actual failing test case.
    if (error.status !== 1) throw error;
    const result = JSON.parse(readFileSync(report, "utf8"));
    if (!(result.numFailedTests > 0)) throw error;
    return { caught: true };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function run() {
  const targets = [...new Set(MUTATIONS.map((m) => m.file))];
  const dirty = execFileSync("git", ["status", "--porcelain", "--", ...targets], {
    cwd: ROOT,
    encoding: "utf8",
  }).trim();
  if (dirty) {
    console.log("mutation check");
    console.log(`  FAIL  target files already dirty, refusing to mutate:\n${dirty}`);
    return { failed: 1, total: MUTATIONS.length };
  }

  console.log("mutation check (each fault must be caught by its suite)");
  if (runSuite([...new Set(MUTATIONS.flatMap((m) => m.tests))]).caught) {
    console.log("  FAIL  unmodified tests already failing");
    return { failed: 1, total: MUTATIONS.length };
  }
  let survived = 0;
  for (const mutation of MUTATIONS) {
    const path = join(ROOT, mutation.file);
    const original = readFileSync(path, "utf8");
    // Match on LF-normalised text so CRLF working trees (Windows) do not
    // defeat multi-line finds; the restore below writes the original back
    // byte-for-byte regardless.
    let mutated = original.replace(/\r\n/g, "\n");
    let applicable = true;
    for (const { find, replace } of mutation.replacements) {
      const occurrences = countOccurrences(mutated, find);
      if (occurrences !== 1) {
        console.log(
          `  ERROR ${mutation.id}: find string occurs ${occurrences}x in ${mutation.file}`,
        );
        applicable = false;
        break;
      }
      mutated = mutated.replace(find, replace);
    }
    if (!applicable) {
      survived += 1;
      continue;
    }
    let outcome;
    try {
      writeFileSync(path, mutated);
      outcome = runSuite(mutation.tests);
    } finally {
      writeFileSync(path, original);
    }
    if (readFileSync(path, "utf8") !== original) {
      console.log(`  FAIL  ${mutation.id}: file not restored byte-for-byte`);
      survived += 1;
      continue;
    }
    if (outcome.caught) {
      console.log(`  caught    ${mutation.id} — ${mutation.why}`);
    } else {
      survived += 1;
      console.log(`  SURVIVED  ${mutation.id} — ${mutation.why}`);
    }
  }

  const after = execFileSync("git", ["status", "--porcelain", "--", ...targets], {
    cwd: ROOT,
    encoding: "utf8",
  }).trim();
  if (after) {
    console.log(`  FAIL  target files dirty after restore:\n${after}`);
    survived += 1;
  }
  console.log(`\n${MUTATIONS.length - survived}/${MUTATIONS.length} mutations caught`);
  return { failed: survived, total: MUTATIONS.length };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
