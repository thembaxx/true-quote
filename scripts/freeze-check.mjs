// The feature freeze in docs/PRODUCT_GOAL.md, enforced: the tool and catalog
// component surface must match the frozen inventory exactly. Adding either
// requires editing the archive block and its decision log in the same change.
// Run with `pnpm check:freeze` (part of `pnpm check`).

import "./lib/alias-hooks.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

const { tools } = await import("../src/lib/tools.ts");

/** Keys of a `components: { ... }` block, by brace depth (same rule as check:agents). */
function componentKeys(source) {
  const start = source.indexOf("components: {");
  if (start === -1) return [];
  const body = source.slice(start + "components: {".length);
  const keys = [];
  let depth = 1;
  let atKey = true;
  for (let i = 0; i < body.length && depth > 0; i += 1) {
    const char = body[i];
    if (char === "{") depth += 1;
    else if (char === "}") depth -= 1;
    else if (depth === 1 && atKey && /[A-Za-z]/.test(char)) {
      const match = body.slice(i).match(/^([A-Za-z][A-Za-z0-9]*)\s*:/);
      if (match) {
        keys.push(match[1]);
        i += match[0].length - 1;
        atKey = false;
      }
    } else if (depth === 1 && char === ",") atKey = true;
  }
  return keys;
}

function frozenList(doc, name) {
  const match = doc.match(new RegExp(`^${name}:\\s*(.+)$`, "m"));
  if (!match) return null;
  return match[1]
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .sort();
}

export async function run() {
  const problems = [];
  let cases = 0;
  const doc = readFileSync(join(ROOT, "docs/PRODUCT_GOAL.md"), "utf8");
  const catalog = readFileSync(join(ROOT, "src/lib/catalog.ts"), "utf8");

  const frozenTools = frozenList(doc, "tools");
  const frozenComponents = frozenList(doc, "components");
  cases += 2;
  if (!frozenTools) problems.push("PRODUCT_GOAL.md has no frozen tools list");
  if (!frozenComponents) problems.push("PRODUCT_GOAL.md has no frozen components list");

  const actualTools = Object.keys(tools).sort();
  const actualComponents = componentKeys(catalog).sort();
  cases += 2;
  if (frozenTools && JSON.stringify(actualTools) !== JSON.stringify(frozenTools)) {
    problems.push(
      `tool surface drifted from the freeze: archive=[${frozenTools.join(", ")}] actual=[${actualTools.join(", ")}]. Update docs/PRODUCT_GOAL.md (list + decision log) in the same change if this is deliberate.`,
    );
  }
  if (frozenComponents && JSON.stringify(actualComponents) !== JSON.stringify(frozenComponents)) {
    problems.push(
      `component surface drifted from the freeze: archive=[${frozenComponents.join(", ")}] actual=[${actualComponents.join(", ")}]. Update docs/PRODUCT_GOAL.md (list + decision log) in the same change if this is deliberate.`,
    );
  }

  console.log("freeze check");
  for (const problem of problems) console.log(`  FAIL  ${problem}`);
  console.log(`\n${cases - problems.length}/${cases} freeze rules hold`);
  return { failed: problems.length, total: cases };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { failed } = await run();
  process.exit(failed === 0 ? 0 : 1);
}
