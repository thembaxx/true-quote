// Inventories the agent-facing text this repo carries and removes the noise:
// identical blobs vendored into several skill roots are counted once.
// Run with `pnpm audit:agents`. It classifies by location only; the judgement
// call (delete / enforce / keep) lives in docs/agent-text-eval.md.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const SKILL_ROOTS = [
  ".agent/skills",
  ".agents/skills",
  ".claude/skills",
  ".codex/skills",
  ".github/skills",
];

const GROUPS = [
  ["root instructions", /^(AGENTS|CLAUDE|CURSOR)\.md$/],
  ["project docs", /^(README|IMPOSSIBLE)\.md$|^design\/.*\.md$|^\.impeccable\/.*\.md$/],
  ["skill catalogue", /^skills-lock\.json$/],
];

function groupOf(path) {
  for (const [name, pattern] of GROUPS) if (pattern.test(path)) return name;
  for (const root of SKILL_ROOTS) if (path.startsWith(`${root}/`)) return `skills: ${root}`;
  if (/\.(mdc|rules)$/.test(path) || path.startsWith(".cursor/")) return "rules";
  return null;
}

export function inventory(files) {
  const rows = new Map();
  const byHash = new Map();

  for (const path of files) {
    const group = groupOf(path);
    if (!group) continue;
    const bytes = readFileSync(path);
    const hash = createHash("sha256").update(bytes).digest("hex");
    if (!byHash.has(hash)) byHash.set(hash, []);
    byHash.get(hash).push(path);
    if (!rows.has(group)) rows.set(group, { files: 0, bytes: 0, hashes: new Set() });
    const row = rows.get(group);
    row.files += 1;
    row.bytes += bytes.length;
    row.hashes.add(hash);
  }

  const groups = [...rows.entries()].map(([group, row]) => ({
    group,
    files: row.files,
    unique: row.hashes.size,
    bytes: row.bytes,
    uniqueBytes: [...row.hashes].reduce(
      (sum, hash) => sum + readFileSync(byHash.get(hash)[0]).length,
      0,
    ),
  }));

  // A blob in more than one skill root is vendored twice, not two documents.
  const duplicates = [...byHash.entries()]
    .filter(([, paths]) => paths.length > 1)
    .map(([hash, paths]) => ({ hash: hash.slice(0, 12), copies: paths.length, paths }));
  return { groups, duplicates };
}

function trackedFiles() {
  return execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
}

export async function run() {
  const { groups, duplicates } = inventory(trackedFiles());
  const width = Math.max(...groups.map((row) => row.group.length));
  console.log("agent-text audit\n");
  for (const row of groups) {
    console.log(
      `  ${row.group.padEnd(width)}  ${String(row.files).padStart(4)} files  ${String(row.unique).padStart(4)} unique  ${String(row.bytes).padStart(9)} B raw  ${String(row.uniqueBytes).padStart(9)} B unique`,
    );
  }
  const totalRaw = groups.reduce((sum, row) => sum + row.bytes, 0);
  const totalUnique = groups.reduce((sum, row) => sum + row.uniqueBytes, 0);
  console.log(`\n  ${totalRaw} B raw, ${totalUnique} B after de-duplicating identical blobs`);
  if (duplicates.length)
    console.log(`  ${duplicates.length} blobs are vendored into more than one root`);
  return { failed: 0, total: groups.length };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await run();
}
